import os
from urllib.parse import urlparse,parse_qs,urlencode
from playwright.sync_api import sync_playwright
base='https://localhost:3421'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--no-sandbox','--no-proxy-server','--disable-dev-shm-usage'])
 p=b.new_page(ignore_https_errors=True,viewport={'width':1350,'height':1000})
 p.set_default_timeout(12000)
 p.goto(base+'/admin/accounts',wait_until='networkidle')
 assert '/login?next=accounts' in p.url,p.url
 p.fill('input[name=email]',os.environ['ADMIN_EMAIL'])
 p.fill('input[name=password]',os.environ['ADMIN_PASSWORD'])
 p.locator('main form button').click()
 p.wait_for_url('**/admin?tab=accounts')
 p.wait_for_selector('.provider-title')
 assert p.locator('.provider>.btn').count()==3
 print('Protected deep link returned to accounts')
 def request(path):
  res=p.request.get(base+path,max_redirects=0)
  assert res.status in [303,307],(res.status,res.text()[:160])
  return res.headers['location']
 def start(key,linked=''):
  path='/api/oauth/'+key
  redirect=urlparse(request(path+linked))
  assert redirect.hostname=={'meta':'www.facebook.com','instagram':'www.instagram.com','threads':'threads.com'}[key],str(redirect)[:100]
  q=parse_qs(redirect.query)
  assert q['redirect_uri']==[base+path]
  assert 'client_secret' not in q
  return path+'?'+urlencode({'code':'test-code','state':q['state'][0]})
 assert request(start('meta')+'bad').endswith('notice=expired')
 for k,suffix in [('instagram',''),('meta',''),('meta','?linked=1'),('threads',''),('instagram','')]:
  cb=start(k,suffix)
  final=request(cb)
  assert final.endswith('notice=connected'),final
  assert request(cb).endswith('notice=expired')
 p.reload(wait_until='networkidle')
 assert p.locator('.destination').count()==5
 for n in ['test-page-1','test-page-2','fixture-provider-token','appsecret-test',os.environ['TOKEN_ENCRYPTION_KEY']]:
  assert n not in p.content()
 for width in [1350,390]:
  p.set_viewport_size({'width':width,'height':930});p.wait_for_timeout(200)
  assert p.evaluate('document.documentElement.scrollWidth')<=width
  p.screenshot(path=os.environ['TMPDIR']+'/accounts-'+str(width)+'.png')
 p.on("dialog",lambda d:d.accept())
 p.locator('.destination').first.get_by_role('button',name='disconnect',exact=True).click()
 p.get_by_text('Disconnected',exact=True).wait_for()
 p.goto(base+'/admin?tab=social',wait_until='networkidle')
 assert p.locator('input[type=checkbox]').count()==4
 print('Mock OAuth callbacks, pagination, reconnect, CSRF, token privacy, phone layout, disconnect & composer passed.')
