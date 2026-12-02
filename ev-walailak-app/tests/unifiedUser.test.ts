import assert from 'node:assert/strict';
import {test} from 'node:test';
import {getLandingPage, isPageAllowed, registerDemoUser, authenticateDemoUser, authenticateUser, readDemoSession, DEMO_ROLE_SHORTCUTS, DEMO_ACCOUNTS_STORAGE_KEY, DEMO_SESSION_STORAGE_KEY} from '../src/auth/demoAuth.ts';
import {isApplicantRole, requiresApprovalGate, parseSupabaseProfile} from '../src/auth/accountAccess.ts';

test('registration has one ordinary User role and no staff role selection', async () => {
  assert.equal(isApplicantRole('User'), true);
  for (const role of ['Student', 'Employee', 'Manager', 'Admin']) assert.equal(isApplicantRole(role), false);
  const values = new Map<string,string>();
  const storage = {getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value)},removeItem:(key:string)=>{values.delete(key)}};
  const result = await registerDemoUser('New User', 'new@example.test', 'LongPassword123!', storage);
  assert.equal(result.error, null);
  assert.equal(result.user?.role, 'User');
  assert.deepEqual(DEMO_ROLE_SHORTCUTS.map(item=>item.role), ['User','Manager','Admin']);
});

test('existing registered accounts keep their identity and password after becoming User', async () => {
  const values = new Map<string,string>();
  const storage = {getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value)},removeItem:(key:string)=>{values.delete(key)}};
  const registration = await registerDemoUser('Existing User','existing@example.test','LongPassword123!',storage);
  assert.ok(registration.user);
  const accounts = JSON.parse(values.get(DEMO_ACCOUNTS_STORAGE_KEY)!);
  for (const legacyRole of ['Student','Employee']) {
    accounts.accounts[0].role = legacyRole;
    values.set(DEMO_ACCOUNTS_STORAGE_KEY,JSON.stringify(accounts));
    values.set(DEMO_SESSION_STORAGE_KEY,JSON.stringify({schemaVersion:1,user:{...registration.user,role:legacyRole}}));
    assert.deepEqual(await authenticateUser('existing@example.test','LongPassword123!',storage),registration.user);
    assert.deepEqual(readDemoSession(storage),registration.user);
  }
});

test('a User can enter the website immediately while staff routes stay restricted', () => {
  assert.equal(getLandingPage('User'), 'home');
  assert.equal(isPageAllowed('User','home'), true);
  assert.equal(isPageAllowed('User','profile-settings'), true);
  assert.equal(isPageAllowed('User','manager'), false);
  assert.equal(isPageAllowed('User','admin'), false);
  assert.equal(requiresApprovalGate({authSource:'supabase',role:'User',accountStatus:'Pending'}), false);
  assert.equal(requiresApprovalGate({authSource:'supabase',accountStatus:'Rejected'}), true);
  assert.equal(requiresApprovalGate({authSource:'supabase',accountStatus:'Suspended'}), true);
  assert.equal(requiresApprovalGate({authSource:'supabase'}), true);
});

test('Pending staff accounts still require review before entering staff pages', () => {
  for (const role of ['Manager','Admin'] as const) {
    assert.equal(requiresApprovalGate({authSource:'supabase',role,accountStatus:'Pending'}),true);
  }
});

test('trusted legacy profile roles are read as User during the migration transition',()=>{
  for(const role of ['Student','Employee']) {
    const profile=parseSupabaseProfile({id:'existing',full_name:'Existing User',requested_role:role,role,account_status:'Pending',driving_permission:false});
    assert.equal(profile?.role,'User');
    assert.equal(profile?.requestedRole,'User');
    assert.equal(parseSupabaseProfile({id:'staff',full_name:'Existing Admin',requested_role:role,role:'Admin',account_status:'Approved',driving_permission:false})?.role,'Admin');
  }
});

test('legacy built-in demo identities retain their own session and login credentials',()=>{
  for(const original of [{id:'demo-student',name:'นภัส',email:'student@demo.wu.ac.th',role:'Student'},{id:'demo-employee',name:'บุคลากรทดลอง',email:'employee@demo.wu.ac.th',role:'Employee'}]) {
    const values=new Map<string,string>([[DEMO_SESSION_STORAGE_KEY,JSON.stringify({schemaVersion:1,user:original})]]);
    const storage={getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value)},removeItem:(key:string)=>{values.delete(key)}};
    const expected={...original,role:'User'};
    assert.deepEqual(readDemoSession(storage),expected);
    assert.deepEqual(authenticateDemoUser(original.email,'Demo1234!',storage),expected);
  }
});
