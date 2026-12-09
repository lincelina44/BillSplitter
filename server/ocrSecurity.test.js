const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createOcrSecurity } = require("./ocrSecurity");

async function securityCases(assert) {
  let time = 0, calls = 0;
  const mockFetch = async (_url, options) => {
    calls++;
    const token = options.headers.Authorization;
    if (token === "Bearer bad.bad.bad") return {status:401,ok:false};
    if (token === "Bearer outage.outage.outage") throw new Error("mock outage");
    return {status:200,ok:true,json:async()=>({id:token})};
  };
  const guard = createOcrSecurity({supabaseUrl:"https://example.supabase.co",publishableKey:"test-public-key",fetchUser:mockFetch,now:()=>time,perUserLimit:2,globalLimit:8,windowMs:60_000});
  async function request(token) {
    let status = 200, nextCalled = false; const headers = {};
    const req={get:()=>token ? `Bearer ${token}` : undefined};
    const res={set(k,v){headers[k]=v;return this;},status(s){status=s;return this;},json(){return this;}};
    await guard(req,res,()=>{nextCalled=true;});
    return {status,nextCalled,headers};
  }
  assert((await request()).status===401,"missing token rejected");
  assert((await request("not-a-jwt")).status===401,"malformed token rejected");
  assert(calls===0,"missing or malformed token never contacts auth service");
  assert((await request("bad.bad.bad")).status===401,"invalid token rejected");
  assert((await request("outage.outage.outage")).status===503,"auth outage fails closed");
  assert((await request("a.a.a")).nextCalled,"authenticated user allowed");
  assert((await request("a.a.a")).nextCalled,"second request allowed");
  const limited=await request("a.a.a");
  assert(limited.status===429&&!limited.nextCalled&&limited.headers["Retry-After"]==="60","per-account rate limit");
  assert((await request("b.b.b")).nextCalled,"different user has separate limit");
  assert((await request("c.c.c")).nextCalled,"global limit permits requests within budget");
  assert((await request("d.d.d")).nextCalled,"last permitted global request");
  const before=calls;
  assert((await request("e.e.e")).status===429&&calls===before,"global limit prevents auth call");
  time=60_000;
  assert((await request("a.a.a")).nextCalled,"rate limit resets");
}

test("OCR authentication, failure handling and request limits", async () => {
  await securityCases((ok, message) => assert.ok(ok, message));
});
