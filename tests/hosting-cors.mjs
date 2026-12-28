import assert from 'node:assert/strict';
import { passwordHandler } from '../supabase/functions/ntac-admin-password/handler.js';
import { deleteMemberHandler } from '../supabase/functions/ntac-admin-delete-member/handler.js';

const production = 'https://ntac.example.com';
const verifiedPreview = 'https://ntac-noltogym.netlify.app';
const legacy = 'https://loveseol716-ops.github.io';
const request = (origin, method = 'OPTIONS') => new Request('https://api.example.invalid', {
  method, headers: origin ? { Origin: origin } : {},
});
for (const factory of [passwordHandler, deleteMemberHandler]) {
  const noDatabase = () => { throw new Error('Preflight/unauthenticated call reached database'); };
  const handler = factory(noDatabase, key => key === 'NTAC_ALLOWED_ORIGINS' ? `${production}, ${legacy}` : undefined);
  for (const origin of [production, legacy]) {
    const response = await handler(request(origin));
    assert.equal(response.status, 204);
    assert.equal(response.headers.get('Access-Control-Allow-Origin'), origin);
    assert.equal(response.headers.get('Vary'), 'Origin');
    assert.equal((await handler(request(origin, 'POST'))).status, 401, 'Allowed origin still requires verified authentication');
  }
  for (const origin of ['https://ntac.example.com.attacker.invalid', 'https://preview.example.com', 'null', undefined]) {
    assert.equal((await handler(request(origin))).headers.get('Access-Control-Allow-Origin'), null);
  }
  const defaultHandler = factory(noDatabase, () => undefined);
  assert.equal((await defaultHandler(request(legacy))).headers.get('Access-Control-Allow-Origin'), legacy);
  assert.equal((await defaultHandler(request(production))).headers.get('Access-Control-Allow-Origin'), null);
  assert.equal((await defaultHandler(request(verifiedPreview))).headers.get('Access-Control-Allow-Origin'), verifiedPreview);
  assert.equal((await defaultHandler(request('https://other.netlify.app'))).headers.get('Access-Control-Allow-Origin'), null);
  const invalidHandler = factory(noDatabase, () => '*, https://ntac.example.com/path, http://ntac.example.com');
  assert.equal((await invalidHandler(request(production))).headers.get('Access-Control-Allow-Origin'), null);
}
console.log('PASS: both admin endpoints support exact configured origins, deny wildcard/preview/suffix origins and still require authentication');
