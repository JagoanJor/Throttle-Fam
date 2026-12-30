from playwright.sync_api import sync_playwright
import os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--no-sandbox','--no-proxy-server','--disable-dev-shm-usage'])
 p=b.new_page()
 p.set_default_timeout(18000)
 p.on("pageerror",lambda error: print('Error',error))
 p.route('https://res.cloudinary.com/**',lambda r:r.fulfill(path='public/1.jpg',content_type='image/jpeg'))
 def go(path):p.goto('http://localhost:3000'+path,wait_until='domcontentloaded');p.wait_for_timeout(450)
 def click(t):p.get_by_text(t,exact=True).first.click();p.wait_for_timeout(650)
 def fill(k,v):p.locator('[name="'+k+'"]').fill(v)
 go('/admin')
 assert '/login' in p.url,p.url
 assert p.request.get('http://localhost:3000/api/cron').status==401
 fill('email',os.environ['ADMIN_EMAIL']);fill('password',os.environ['ADMIN_PASSWORD']);click('Sign in')
 p.wait_for_url('**/admin')
 print('login OK')
 go('/admin?tab=stock');click('+ Add motorcycle')
 for k,v in dict(brand='Sample',model='Test Bike',year='2020',price='22000000',mileage='2200',transmission='Manual').items():fill(k,v)
 p.route('**/api/upload',lambda r:r.fulfill(json={'id':'throttle/test','url':'https://res.cloudinary.com/sample/image/upload/throttle/test.jpg'}))
 p.locator('input[type=file]').set_input_files('public/1.jpg')
 p.get_by_text('Primary').wait_for()
 p.check('input[name=featured]')
 click('Save motorcycle')
 print(p.locator('body').inner_text()[:400])
 click('Edit');fill('model','Sport');click('Save motorcycle');click('Mark sold')
 go('/catalog?search=sport');assert p.locator('.SOLD').count()==1
 p.locator('.card').first.click();p.wait_for_load_state('networkidle')
 assert 'Contact seller' not in p.locator('body').inner_text()
 go('/admin?tab=settings');p.select_option('[name=visibility]','AVAILABLE');click('Save settings')
 go('/catalog');assert p.locator('.card').count()==0
 go('/admin?tab=stock');click('Mark available')
 for w in [390,1366]:
  p.set_viewport_size({'width':w,'height':850})
  for path in ['/','/catalog','/admin','/admin?tab=stock','/admin?tab=social']:
   go(path);assert p.evaluate('document.documentElement.scrollWidth')<=w,(w,path)
   if path=='/':p.screenshot(path='/tmp/home'+str(w)+'.png')
 p.on('dialog',lambda d:d.accept())
 go('/admin?tab=stock')
 click('Delete');p.wait_for_timeout(1000)
 go('/catalog');assert p.locator('.card').count()==0
 print('Stock, catalog, visibility, layout OK')
