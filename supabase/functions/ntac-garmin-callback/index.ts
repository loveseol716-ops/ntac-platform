Deno.serve(async (req: Request) => {
 const headers={'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}
 const url=new URL(req.url)
 const home=(result:string)=>new Response(null,{status:303,headers:{...headers,Location:'https://loveseol716-ops.github.io/ntac-platform/?garmin='+encodeURIComponent(result)}})
 if(req.method!=='GET')return new Response('Method not allowed',{status:405,headers})
 if(url.pathname.endsWith('/icon.png'))return new Response(Uint8Array.from(atob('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'),x=>x.charCodeAt(0)),{headers:{'Content-Type':'image/png','Cache-Control':'public,max-age=86400'}})
 if(url.searchParams.has('error'))return home('cancel')
 const fail=(message:string,status=400)=>new Response(message,{status,headers})
 const env=(k:string)=>Deno.env.get(k) || ''
 const base=env('SUPABASE_URL'),key=env('SUPABASE_SERVICE_ROLE_KEY'),client_id=env('GARMIN_CLIENT_ID').trim(),client_secret=env('GARMIN_CLIENT_SECRET').trim()
 const redirect_uri=base+'/functions/v1/ntac-garmin-callback'
 const enc=(s:string)=>new TextEncoder().encode(s)
 const b64=(a:ArrayBuffer)=>btoa(String.fromCharCode(...new Uint8Array(a))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
 const rpc=async(op:string,code_id:string,info={})=>{
 const res=await fetch(base+'/rest/v1/rpc/ntac_garmin_pilot',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({op,code_id,info})})
 if(!res.ok)throw Error()
 return await res.json()
 }
 try{
 if(!client_id||!client_secret)return fail('Garmin 설정 확인 필요',503)
 const signKey=await crypto.subtle.importKey('raw',enc(client_secret),{name:'HMAC',hash:'SHA-256'},false,['sign'])
 const sign=async(v:string)=>b64(await crypto.subtle.sign('HMAC',signKey,enc(v)))
 const ticket=url.searchParams.get('start')
 if(ticket){
 const {state:id}=await rpc('start',ticket)
 const state=id+'.'+await sign('state:'+id)
 const code_challenge=b64(await crypto.subtle.digest('SHA-256',enc(await sign('pkce:'+id))))
 const params=new URLSearchParams({client_id,redirect_uri,response_type:'code',state,code_challenge,code_challenge_method:'S256'})
 return new Response(null,{status:302,headers:{...headers,Location:'https://connect.garmin.com/oauth2Confirm?'+params}})
 }
 const state=url.searchParams.get('state')||'',id=state.split('.')[0],code=url.searchParams.get('code')
 if(!code||!id||state!==id+'.'+await sign('state:'+id))return fail('NTAC에서 가민 연결을 시작해 주세요.',403)
 const tr=await fetch('https://diauth.garmin.com/di-oauth2-service/oauth/token',{method:'POST',body:new URLSearchParams({grant_type:'authorization_code',client_id,client_secret,code,redirect_uri,code_verifier:await sign('pkce:'+id)}),redirect:'error'})
 if(!tr.ok)return home('failed')
 const tokens=await tr.json()
 const user=async(path:string)=>{const r=await fetch('https://apis.garmin.com/wellness-api/rest/user/'+path,{headers:{Authorization:'Bearer '+tokens.access_token},redirect:'error'});if(!r.ok)throw Error();return r.json()}
 const [{userId},permissions]=await Promise.all([user('id'),user('permissions')])
 if(!Array.isArray(permissions?.permissions)||!permissions.permissions.includes('ACTIVITY_EXPORT'))return home('permission')
 const result=await rpc('finish',id,{userId,permissions,tokens})
 return home(result.pending)
 }catch{return home('failed')}
})