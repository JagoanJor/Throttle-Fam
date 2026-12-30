import json, sys, os
from pathlib import Path
from urllib.parse import urlparse,parse_qs,urlencode
from playwright.sync_api import sync_playwright
home=Path(os.environ['TF_TEST_DIR'])
assert home==Path.home() and (home/'.test-directory').is_file()
data=home/'.throttle-fam-local'
secret=json.loads((data/'dealer.json').read_text())
base='http://127.0.0.1:3080'
receiver='http://127.0.0.1:3081'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--no-sandbox','--no-proxy-server','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':1400,'height':950})
 p.set_default_timeout(12000)
 p.goto(base+'/',wait_until='networkidle')
 assert 'New listings will appear here.' in p.locator("body").inner_text()
 assert not p.locator(".card").count()
 p.goto(base+'/admin/accounts',wait_until='networkidle')
 p.fill('[name=email]',secret['email'])
 p.fill('[name=password]',secret['password'])
 p.locator('main form button').click()
 p.wait_for_url('**/admin?tab=accounts')
 p.wait_for_selector('.local-config')
 print('Local dealer login OK')
 def result(s):
  p.wait_for_url('**notice='+s+'*')
  p.wait_for_load_state('networkidle')
 def save(form):
  with p.expect_navigation(wait_until='networkidle'):
   form.locator('button').first.click()
  assert 'notice=saved' in p.url,p.url
 def req(url):
  r=p.request.get(url,max_redirects=0)
  assert r.status in [303,307],r.status
  return r.headers['location']
 if sys.argv[1]=='first':
  for path in ['/', '/login','/admin','/api/local-setup','/api/cron','/api/oauth/test','/api/oauth/meta?code=bad']:
   assert p.request.get(receiver+path).status==404,path
  assert p.request.post(base+'/api/local-setup',headers={'Origin':'https://wrong.test'},form={'provider':'meta'}).status==403
  assert p.request.post(base+'/api/local-setup',headers={'Origin':base},form={'provider':'callback','origin':'http://bad.test'},max_redirects=0).headers['location'].endswith('notice=badurl')
  print('Relay isolation and origin checks OK')
  for w in (1400,390):
   p.set_viewport_size({'width':w,'height':950})
   p.wait_for_timeout(150)
   assert p.evaluate('document.documentElement.scrollWidth')<=w
   if os.getenv('TF_SCREEN'):p.screenshot(path=os.environ['TF_SCREEN']+str(w)+'.png')
  p.set_viewport_size({'width':1400,'height':950})
  p.fill('[name=origin]','https://callback.test')
  save(p.locator('.local-config form'))
  for i,key in enumerate(['instagram','meta','threads']):
   card=p.locator('#card-'+key)
   form=card.locator('.local-app')
   form.locator('[name=appId]').fill(str(100000+i))
   form.locator('[name=secret]').fill('test-only-'+key)
   save(form)
   path='/api/oauth/'+key
   assert card.locator('a.btn').get_attribute('href')==path
   q=parse_qs(urlparse(req(base+path)).query)
   assert q['redirect_uri']==['https://callback.test'+path]
   assert q['client_id']==[str(100000+i)]
   ticket=req(receiver+path+'?'+urlencode({'state':q['state'][0],'code':'private-test-code'}))
   assert ticket.startswith(base+path+'?ticket=') and 'private-test-code' not in ticket
   final=req(ticket)
   assert 'notice=connected' in final,final
   assert req(ticket).endswith('notice=expired')
   print(key,'OAuth and one-time callback OK')
  p.goto(base+'/admin/accounts',wait_until='networkidle')
  assert '17841300000000007' in p.locator('body').inner_text()
  for row in p.locator('.destination').all():
   row.get_by_text('Check connection',exact=True).click()
   p.wait_for_selector('.success')
   p.wait_for_timeout(400)
   assert 'notice=verified' in p.url,p.url
   p.goto(base+'/admin/accounts',wait_until='networkidle')
  print("Three live-profile checks with fixture replies OK")
 else:
  assert p.locator('.destination .healthy').count()==3
  assert p.locator('.provider>a.btn').count()==3
  assert p.locator('[name=origin]').input_value()=='https://callback.test'
  print('Saved credentials, login and three connected accounts survived restart')
  (home/'revoke-page').touch()
  page=p.locator('.destination').filter(has_text='Example page')
  page.get_by_text('Check connection',exact=True).click()
  p.wait_for_url('**notice=revoked')
  page.get_by_text('Expired',exact=True).wait_for()
  p.on('dialog',lambda d:d.accept())
  page.get_by_text('disconnect',exact=True).click()
  page.get_by_text('Disconnected',exact=True).wait_for()
  print('Revoked token and disconnect OK')
 for value in ['test-private-token','test-only-','test-page-token',secret['encryption'],secret['database']]:
  assert value not in p.content()
  assert value not in (data/'apps.enc').read_text()
 p.goto(base+'/admin?tab=social',wait_until='networkidle')
 assert p.locator('input[type=checkbox]').count()==(3 if sys.argv[1]=='first' else 2)
 print("No secret exposure and composer count OK")
 b.close()
