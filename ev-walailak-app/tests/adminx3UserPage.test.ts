import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {test} from 'node:test';
import {createServer} from 'vite';
import type {MyOperations,OperationsSnapshot} from '../src/features/operations/types';

test('real driver sees vehicle and consent blockers while consent remains readable',async()=>{
  const vite=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom'});
  try{
    const {default:LiveUserPage}=await vite.ssrLoadModule('/src/features/operations/LiveUserPage.tsx');
    const data={account:{id:'driver',name:'Test Driver',phone:'',role:'User',status:'Approved',account_status_reason:'',driving_permission:true,induction_confirmed:true},vehicle_availability:'unknown',session:null,
      consent_versions:{privacy:null,terms:null,privacy_text:null,terms_text:null},project_phone:'',notices:[],trips:[],own_vehicle:null} as unknown as MyOperations;
    const html=renderToStaticMarkup(createElement(LiveUserPage,{user:{id:'driver',name:'Test Driver',role:'User',email:'driver@example.test',authSource:'supabase',accountStatus:'Approved',drivingPermission:true},data,loading:false,error:'',busy:false,onRefresh:async()=>undefined,onRun:async()=>false,onRequestSession:async()=>false,onSessionAction:async()=>false}));
    assert.ok(html.includes('รอยืนยันความพร้อมจากรถ'));
    assert.ok(html.includes('รอเผยแพร่ Privacy Notice และข้อตกลง'));
    const startForm=html.slice(html.indexOf('class="user-start-form"'),html.indexOf('</form>',html.indexOf('class="user-start-form"')));
    assert.match(startForm,/<fieldset disabled=""/);
    assert.ok(startForm.indexOf('</fieldset>')<startForm.indexOf('<details>'));
  }finally{await vite.close();}
});

test('real driver screens show authoritative empty states and owner controls',async()=>{
  const vite=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom'});
  try{
    const {default:LiveUserPage}=await vite.ssrLoadModule('/src/features/operations/LiveUserPage.tsx');
    const props={user:{id:'driver',name:'Test Driver',role:'User',email:'driver@example.test',authSource:'supabase',accountStatus:'Approved',drivingPermission:true},data:null,loading:true,error:'',busy:false,onRefresh:async()=>undefined,onRun:async()=>false,onRequestSession:async()=>false,onSessionAction:async()=>false};
    const html=renderToStaticMarkup(createElement(LiveUserPage,{...props,view:'overview'}))+renderToStaticMarkup(createElement(LiveUserPage,{...props,view:'ride'}));
    for(const label of ['Session จริง','ยืนยันตรวจรถและความปลอดภัยแล้ว','My Trips','รายงานปัญหารถ','คำเตือนและการทบทวน','ข้อมูลจากรถ'])assert.ok(html.includes(label),label);
    assert.equal(html.includes('นภัส'),false);
    assert.equal(html.includes('10:42:16'),false);
  }finally{await vite.close();}
});

test('real Manager operations use scoped alerts and report states',async()=>{
  const vite=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom'});
  try{
    const {default:ManagerOperationsPage}=await vite.ssrLoadModule('/src/features/operations/ManagerOperationsPage.tsx');
    const html=renderToStaticMarkup(createElement(ManagerOperationsPage,{user:{id:'manager',name:'Test Manager',role:'Manager',email:'manager@example.test',authSource:'supabase',accountStatus:'Approved',drivingPermission:false},view:'overview',onViewChange:()=>undefined,data:null,loading:true,error:'',busy:false,onRefresh:async()=>undefined,onRun:async()=>false}));
    for(const label of ['ภาพรวมการปฏิบัติงาน','ศูนย์แจ้งเตือนปฏิบัติการ','รายงานรายวัน','Safety Block'])assert.ok(html.includes(label),label);
    assert.equal(html.includes('นภัส'),false);
    assert.equal(html.includes('12</strong>'),false);
  }finally{await vite.close();}
});

test('Manager can see authorized No-show review and release controls',async()=>{
  const vite=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom'});
  try{
    const {default:OperationalReviews}=await vite.ssrLoadModule('/src/features/operations/OperationalReviews.tsx');
    const data={service:{manual_out_of_service:false,safety_block_active:false,final_confirmation_required:false,service_reason:''},current_session:null,
      no_show_events:[{id:'event-1',user_name:'User One',occurred_at:new Date().toISOString(),fault_status:'Counted',counted:true}],no_show_reviews:[],
      cycles:[{id:'cycle-1',user_name:'User One',release_pending:true,count_value:0,restricted_until:new Date().toISOString()}],trip_reports:[],inspections:[],issues:[],gps_reviews:[],return_checks:[],accounts:[]};
    const html=renderToStaticMarkup(createElement(OperationalReviews,{data:data as unknown as OperationsSnapshot,disabled:false,run:async()=>true,isManager:true}));
    assert.ok(html.includes('ผลตรวจหลักฐาน'));
    assert.ok(html.includes('อนุมัติปลด No-show'));
    assert.equal(html.includes('ปิด Session กรณีพิเศษ'),false);
  }finally{await vite.close();}
});

test('rejected and suspended accounts can reach appeal guidance without a fake success state',async()=>{
  const vite=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom'});
  try{
    const {default:ApprovalStatusPage}=await vite.ssrLoadModule('/src/pages/ApprovalStatusPage.tsx');
    for(const status of ['Rejected','Suspended'] as const){
      const html=renderToStaticMarkup(createElement(ApprovalStatusPage,{user:{id:'blocked',name:'Blocked User',email:'blocked@example.test',role:'User',authSource:'supabase',accountStatus:status,drivingPermission:false},onLogout:()=>undefined,operations:null}));
      assert.ok(html.includes('ขออุทธรณ์ผลบัญชี'));
      assert.ok(html.includes('ส่งคำขออุทธรณ์'));
      assert.ok(html.includes('disabled'));
      assert.equal(html.includes('อนุมัติอัตโนมัติ'),false);
    }
  }finally{await vite.close();}
});
