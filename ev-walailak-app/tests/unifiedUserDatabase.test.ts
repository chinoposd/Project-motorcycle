import assert from 'node:assert/strict';
import {test} from 'node:test';
import {ids,operationsDb} from './helpers/operationsDb.ts';

test('existing profiles and announcement audiences migrate without changing approval or historical audit',async()=>{
  const legacyId='00000000-0000-4000-8000-000000000091';
  const store=await operationsDb(async db=>{
    await db.query('insert into auth.users(id,email,raw_user_meta_data) values ($1,$2,$3)',[legacyId,'legacy@example.test',{requested_role:'Employee',full_name:'Legacy account'}]);
    await db.query("insert into ops_driving_permission_requests(user_id,status,documents_verified_at) values($1,'Approved',now())",[legacyId]);
    await db.query("update profiles set account_status='Approved',driving_permission=true,induction_confirmed=true where id=$1",[legacyId]);
    await db.query("insert into admin_announcements(title,body,audience_roles,created_by,updated_by) values('Legacy announcement','Keep this announcement',array['Student','Employee'],$1,$1)",[legacyId]);
    await db.query("insert into admin_account_review_audit(actor_id,target_account_id,decision,previous_account_status,resulting_account_status,requested_role,assigned_role,affiliation_verified) values($1,$1,'Approved','Pending','Approved','Employee','Employee',true)",[legacyId]);
  });
  try {
    const profile=await store.db.query('select role,requested_role,account_status,driving_permission,induction_confirmed from profiles where id=$1',[legacyId]);
    assert.deepEqual(profile.rows[0],{role:'User',requested_role:'User',account_status:'Approved',driving_permission:true,induction_confirmed:true});
    const announcement=await store.db.query('select audience_roles from admin_announcements');
    assert.deepEqual(announcement.rows[0],{audience_roles:['User']});
    const history=await store.db.query('select requested_role,assigned_role from admin_account_review_audit');
    assert.deepEqual(history.rows[0],{requested_role:'Employee',assigned_role:'Employee'});
    await assert.rejects(store.db.query("update profiles set role='Student' where id=$1",[legacyId]),/check constraint/i);
    const portal=await store.rpc<{permission_accounts:{id:string;role:string}[]}>(ids.admin,'admin_portal_snapshot');
    assert.equal(portal.permission_accounts.find(account=>account.id===legacyId)?.role,'User');
    await store.rpc(ids.admin,'admin_operations_action',['register_nfc',{user_id:legacyId,card_ref:'USER-LEGACY-CARD',reason:'Verified the converted User account'}]);
  } finally {await store.db.close();}
});

test('signup always creates a Pending User without driving privileges',async()=>{
  const store=await operationsDb();
  try {
    for (const [suffix,metadata] of [['71',{}],['72',{requested_role:'User'}],['73',{requested_role:'Admin',role:'Admin',driving_permission:true}]] as const) {
      const id=`00000000-0000-4000-8000-0000000000${suffix}`;
      await store.db.query('insert into auth.users(id,email,raw_user_meta_data) values ($1,$2,$3)',[id,`new${suffix}@example.test`,metadata]);
      const profile=await store.db.query('select requested_role,role,account_status,driving_permission,induction_confirmed from profiles where id=$1',[id]);
      assert.deepEqual(profile.rows[0],{requested_role:'User',role:'User',account_status:'Pending',driving_permission:false,induction_confirmed:false});
      const mine=await store.rpc<{account:{role:string;status:string};own_vehicle:unknown}>(id,'my_operations_snapshot');
      assert.equal(mine.account.role,'User');
      assert.equal(mine.account.status,'Pending');
      assert.equal(mine.own_vehicle,null);
      await assert.rejects(store.rpc(id,'request_web_session',[true,true,'00000000-0000-4000-8000-000000000081']),/Approved|permission|access/i);
      await assert.rejects(store.rpc(id,'admin_operations_snapshot',['2026-12-02']),/access required/i);
    }
    const mine=await store.rpc<{account:{role:string}}>(ids.student,'my_operations_snapshot');
    assert.equal(mine.account.role,'User');
  } finally {await store.db.close();}
});


test('User driving requests retain document review and induction checks from develop',async()=>{
  const store=await operationsDb();
  const id='00000000-0000-4000-8000-000000000092';
  try {
    await store.db.query('insert into auth.users(id,email) values($1,$2)',[id,'new-driver@example.test']);
    await assert.rejects(store.rpc(id,'request_driving_permission'),/Approved/i);
    await store.rpc(ids.admin,'admin_review_pending_account',[id,'Approved','User',true,'Verified identity in person']);
    const request=await store.rpc<{id:string;status:string}>(id,'request_driving_permission');
    assert.equal(request.status,'Pending');
    await assert.rejects(store.rpc(id,'admin_review_driving_permission_request',[request.id,'approve','Cannot approve myself',true,true]),/Admin/i);
    const cancelled=await store.rpc<{status:string}>(id,'cancel_driving_permission_request');
    assert.equal(cancelled.status,'Cancelled');
    const reopened=await store.rpc<{id:string}>(id,'request_driving_permission');
    await assert.rejects(store.rpc(ids.admin,'admin_review_driving_permission_request',[reopened.id,'approve','Documents still missing',true,false]),/documents/i);
    await store.rpc(ids.admin,'admin_review_driving_permission_request',[reopened.id,'approve','Documents and induction verified',true,true]);
    const result=await store.db.query('select role,driving_permission,induction_confirmed from profiles where id=$1',[id]);
    assert.deepEqual(result.rows[0],{role:'User',driving_permission:true,induction_confirmed:true});
  } finally {await store.db.close();}
});
