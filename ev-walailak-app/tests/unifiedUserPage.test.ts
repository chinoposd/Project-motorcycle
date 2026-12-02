import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {test} from 'node:test';
import {createServer} from 'vite';

test('registration does not ask for a role and explains immediate website access',async()=>{
  const vite=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom'});
  try {
    const {default:RegisterPage}=await vite.ssrLoadModule('/src/pages/RegisterPage.tsx');
    const html=renderToStaticMarkup(createElement(RegisterPage,{onClose:()=>{},onLogin:()=>{}}));
    assert.equal(html.includes('register-applicant-type'),false);
    assert.equal(html.includes('Student'),false);
    assert.equal(html.includes('Employee'),false);
    assert.ok(html.includes('เข้าสู่หน้าผู้ใช้ได้ทันที'));
  } finally {await vite.close();}
});

test('Pending User sees verification guidance and cannot request a vehicle even with stale permission',async()=>{
  const vite=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom'});
  try {
    const {default:LiveUserPage}=await vite.ssrLoadModule('/src/features/operations/LiveUserPage.tsx');
    const html=renderToStaticMarkup(createElement(LiveUserPage,{
      view:'overview',user:{id:'pending',name:'New User',role:'User',email:'new@example.test',authSource:'supabase',accountStatus:'Pending',drivingPermission:true},
      data:{account:{status:'Pending',driving_permission:true,induction_confirmed:true},vehicle_availability:'available',session:null,consent_versions:{privacy:'1',terms:'1',privacy_text:'Privacy',terms_text:'Terms'}},
      loading:false,error:'',busy:false,onRefresh:async()=>{},onRun:async()=>false,onRequestSession:async()=>false,onSessionAction:async()=>false,
    }));
    assert.ok(html.includes('ยืนยันตัวตน'));
    assert.match(html,/<fieldset disabled="">/);
  } finally {await vite.close();}
});

test('Pending User cannot submit an operational vehicle report before verification',async()=>{
  const vite=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom'});
  try {
    const {default:LiveUserPage}=await vite.ssrLoadModule('/src/features/operations/LiveUserPage.tsx');
    const html=renderToStaticMarkup(createElement(LiveUserPage,{
      view:'overview',user:{id:'pending',name:'New User',role:'User',email:'new@example.test',authSource:'supabase',accountStatus:'Pending',drivingPermission:false},
      data:{account:{status:'Pending',driving_permission:true,induction_confirmed:true},vehicle_availability:'unknown',session:null,consent_versions:{}},loading:false,error:'',busy:false,
      onRefresh:async()=>{},onRun:async()=>false,onRequestSession:async()=>false,onSessionAction:async()=>false,
    }));
    const report=html.slice(html.indexOf('รายงานปัญหารถ'),html.indexOf('ส่งรายงานปัญหา'));
    assert.match(report,/<fieldset disabled="">/);
  } finally {await vite.close();}
});
