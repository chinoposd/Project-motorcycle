import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createServer} from 'vite';

test('legacy prototype roles migrate without resetting trips, reports, settings or active sessions',async()=>{
  const vite=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom'});
  const originalWindow=Object.getOwnPropertyDescriptor(globalThis,'window');
  try {
    const state=await vite.ssrLoadModule('/src/data/prototypeState.ts');
    for(const role of ['Student','Employee']) {
      const legacy=state.createInitialPrototypeState();
      legacy.accounts[0].role=role;
      legacy.session={id:'legacy-active',userId:'registered-existing',driverName:'Existing User',driverRole:role,driverPhone:null,status:'active',startedAt:'2026-12-02T08:00:00+07:00',reserveExpiresAt:null,distanceKm:8,lastPositionAt:'2026-12-02T08:30:00+07:00'};
      legacy.trips=[{sessionId:'historic-trip',userId:'registered-existing',driverName:'Existing User',startedAt:'2026-11-01T08:00:00+07:00',endedAt:'2026-11-01T09:00:00+07:00',durationMinutes:60,distanceKm:12}];
      legacy.service.serviceReason='Preserve existing maintenance settings';
      legacy.auditLog=[{id:'historic-audit',actorId:'registered-existing',actorName:'Existing User',action:'User action',target:'vehicle',reason:'Preserve history',createdAt:'2026-12-01T08:00:00+07:00'}];
      legacy.privacyRequests=[{id:'historic-request',requesterId:'registered-existing',requesterName:'Existing User',requestType:'access',details:'Preserve pending request',state:'submitted',createdAt:'2026-12-01T08:00:00+07:00'}];
      let raw=JSON.stringify(legacy);
      const storage={getItem:()=>raw,setItem:(_key:string,value:string)=>{raw=value}};
      Object.defineProperty(globalThis,'window',{configurable:true,value:{localStorage:storage}});
      const expected={...legacy,accounts:legacy.accounts.map((account:Record<string,unknown>)=>({...account,role:account.role===role?'User':account.role})),session:{...legacy.session,driverRole:'User'}};
      assert.deepEqual(state.readPrototypeState(storage),expected);
      assert.deepEqual(state.readLatestPrototypeState(state.createInitialPrototypeState()),expected);
      assert.equal(state.writePrototypeState(state.readPrototypeState(storage),storage),true);
      assert.deepEqual(JSON.parse(raw),expected);
    }
  } finally {
    if(originalWindow)Object.defineProperty(globalThis,'window',originalWindow);else Reflect.deleteProperty(globalThis,'window');
    await vite.close();
  }
});

test('merged demo trip history keeps a unique ID for every trip',async()=>{
  const vite=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom'});
  try {
    const {createInitialPrototypeState}=await vite.ssrLoadModule('/src/data/prototypeState.ts');
    const trips=createInitialPrototypeState().trips;
    assert.equal(new Set(trips.map((trip:{sessionId:string})=>trip.sessionId)).size,trips.length);
  }finally{await vite.close();}
});
