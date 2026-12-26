from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import shutil,tempfile,threading,subprocess,os,sys
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
source=Path(__file__).resolve().parents[1]
tmp=tempfile.TemporaryDirectory();root=Path(tmp.name);repo=root/'shutterLab';shutil.copytree(source,repo,ignore=shutil.ignore_patterns('.git','__pycache__'))
srv=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{srv.server_port}/shutterLab/'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM') or shutil.which('chromium'),args=['--no-sandbox'])
 ctx=b.new_context(viewport={'width':393,'height':852});p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(url);expect(p.locator('#offline')).to_have_text('离线可用')
 shutter=p.locator('#shutter strong')
 def expect_defaults():
  expect(shutter).to_have_text('1/60 s')
  expect(p.locator('#fs')).to_have_value('30')
  expect(p.locator('#fo')).to_have_value('30')
  expect(p.locator('[data-field="k"][data-value="1"]')).to_have_attribute('aria-pressed','true')
  expect(p.locator('[data-field="b"][data-value="180"]')).to_have_attribute('aria-pressed','true')
  expect(p.locator('.effect')).to_contain_text('成片 180°')
 expect_defaults()
 def overflow(): assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
 def field(name,value):p.locator(f'[data-field="{name}"][data-value="{value}"]').click()
 def edit(name,value):
  p.locator(f'[data-edit="{name}"]').click()
  p.locator('#input').fill(value);p.locator('#apply').click()
 expect(p.locator('nav, table, [data-mode]')).to_have_count(0)
 assert p.locator('main').bounding_box()['height']==852
 for control, value in [('fs','60'),('fo','24')]:
  picker=p.locator('#'+control).element_handle()
  picker.select_option(value)
  assert picker.evaluate('el=>el===document.getElementById(el.id)')
  expect(p.locator('#'+control)).to_have_value(value)
  if control=='fs':
   expect(p.locator('.values div strong')).to_have_text('360°')
   expect(p.locator('.effect b')).to_have_text('成片 180°')
 expect(shutter).to_have_text('1/48 s')
 field('k',20)
 field('b',90)
 p.once('dialog',lambda dialog:dialog.accept())
 p.locator('#reset').click()
 expect_defaults()
 print('PASS default settings on first load and reset',flush=True)
 guides=[
  (45,'极致定格','水花、爆破'),(90,'凝固运动','体育、动作戏'),
  (135,'清晰动感','运动、跟拍'),(180,'日常自然','人像、街拍'),
  (270,'柔和流动','溪流、舞蹈'),(360,'强化拖影','夜间车流')
 ]
 for width in [320,393]:
  p.set_viewport_size({'width':width,'height':852})
  for angle,intent,scene in guides:
   field('b',angle)
   expect(p.locator('.effect span')).to_have_text(f'{intent} · {scene}')
   assert p.locator('.effect span').evaluate("e=>e.offsetHeight<=Math.ceil(parseFloat(getComputedStyle(e).lineHeight))")
   overflow()
 field('k',10)
 field('b',270);expect(shutter).to_have_text('1/4 s')
 expect(p.locator('.effect')).to_contain_text('成片 270°')
 edit('t','1/0');expect(p.locator('#error')).to_contain_text('1/120')
 p.locator('#input').fill('1/4');p.locator('#apply').click()
 field('k',5);expect(p.locator('.warn b')).to_have_text('成片 540°')
 expect(p.locator('.warn span')).to_have_text('超长拖影 · 运动可能不连贯')
 p.reload();expect(p.locator('.warn b')).to_have_text('成片 540°')
 edit('k','7.5');expect(p.locator('.effect b')).to_have_text('成片 360°')
 expect(p.locator('.warn')).to_have_count(0)
 expect(p.locator('.effect strong')).to_have_text('强化拖影')
 field('b',180);field('k',10);expect(shutter).to_have_text('1/6 s')
 edit('b','135.5');expect(p.locator('.effect b')).to_have_text('成片 135.5°')
 for width,height in [(320,700),(375,812),(390,844),(393,852),(430,932),(852,393),(1280,800)]:
  p.set_viewport_size({'width':width,'height':height})
  overflow()
  assert p.locator('#content select').count()==2
  assert len(set(p.locator('#content select').evaluate_all('els=>els.map(e=>e.getBoundingClientRect().top)')))==1
 print('PASS 7 viewport sizes, single-page layout, manual lock, custom values, persistence and validation',flush=True)
 p.set_viewport_size({'width':393,'height':852})
 ctx.set_offline(True);p.reload();expect(p.locator('#offline')).to_have_text('离线可用');p.close();p=ctx.new_page();p.goto(url)
 edit('t','1/40');expect(p.locator('.effect b')).to_have_text('成片 27°');ctx.set_offline(False)
 print('PASS project-scope offline reload/reopen and calculation',flush=True)
 p.evaluate("caches.open('unrelated-test')");other=ctx.new_page();other.goto(url)
 version=int(p.locator('script[type=module]').get_attribute('src').rsplit('=',1)[1])
 next_version=f'v={version+1}'
 subprocess.run([sys.executable,str(repo/'tools/release.py'),str(version+1)],check=True)
 p.evaluate('navigator.serviceWorker.getRegistration().then(r=>r.update())')
 expect(p.locator('#update')).to_be_visible();assert p.locator('link[rel=stylesheet]').get_attribute('href').endswith(f'v={version}')
 p.locator('#update').click();p.wait_for_function(f"document.querySelector('link[rel=stylesheet]').href.endsWith('{next_version}')")
 expect(p.locator('#offline')).to_have_text('离线可用');expect(other.locator('#update')).to_be_visible();other.locator('#update').click()
 other.wait_for_function(f"document.querySelector('script[type=module]').src.endsWith('{next_version}')")
 assert p.evaluate("caches.has('unrelated-test')")
 subprocess.run([sys.executable,str(repo/'tools/release.py'),str(version+2)],check=True)
 (repo/'calculator.mjs').write_text('broken package')
 p.evaluate('navigator.serviceWorker.getRegistration().then(r=>r.update())');p.wait_for_function("document.querySelector('#offline').textContent.includes('失败')")
 p.reload();expect(p.locator('#offline')).to_have_text('离线可用');assert p.locator('script[type=module]').get_attribute('src').endswith(next_version)
 print('PASS explicit update, sibling tab reload, integrity failure rollback, unrelated cache preservation',flush=True)
 shutil.copyfile(source/'calculator.mjs',repo/'calculator.mjs')
 ctx2=b.new_context()
 ctx2.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw Error('disabled')}})")
 q=ctx2.new_page();q.goto(url)
 expect(q.locator('#shutter strong')).to_have_text('1/60 s')
 expect(q.locator('#storage')).to_contain_text('无法保存')
 ctx3=b.new_context();fresh=ctx3.new_page()
 (repo/'icons/icon-192.png').unlink()
 fresh.goto(url);expect(fresh.locator('#offline')).to_contain_text('失败')
 expect(fresh.locator('#shutter strong')).to_have_text('1/60 s')
 assert not errors,errors
 print('PASS storage-disabled calculation',flush=True)
 b.close()
srv.shutdown()
