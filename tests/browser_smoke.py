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
 p.goto(url);expect(p.locator('#offline')).to_have_text('离线可用');expect(p.locator('#result strong')).to_have_text('1/6 s')
 def mode(m):p.locator(f'[data-mode="{m}"]').click()
 def overflow(): assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
 p.locator('#transfer').click();expect(p.locator('#result strong')).to_have_text('180°')
 p.locator('#t').fill('1/0');expect(p.locator('#result')).to_contain_text('有效曝光')
 p.locator('#t').fill('1/4');expect(p.locator('#result strong')).to_have_text('270°')
 p.locator('#duration summary').click();expect(p.locator('#durationResult')).to_contain_text('00:01:00')
 p.locator('#dm').select_option('speed');p.locator('#os').fill('15');expect(p.locator('#durationResult')).to_contain_text('8×')
 p.locator('#apply').click();expect(p.locator('#k')).to_have_value('8')
 p.reload();expect(p.locator('#k')).to_have_value('8')
 for width,height in [(320,700),(375,812),(390,844),(393,852),(430,932),(852,393),(1280,800)]:
  p.set_viewport_size({'width':width,'height':height})
  for m in ['拍摄快门','成片快门','速查']:
   mode(m);overflow()
   if m=='成片快门':assert p.locator('meter').is_visible()==(width>=360)
  assert len(set(p.locator('#content select').evaluate_all('els=>els.map(e=>e.getBoundingClientRect().top)')))==1
 print('PASS 7 viewport sizes, all modes, transfer, duration, persistence, fraction validation',flush=True)
 p.set_viewport_size({'width':393,'height':852})
 boundary=p.locator('[data-row="2"][data-col="0"]')
 expect(boundary).to_have_text('90°')
 assert 'blue' in boundary.get_attribute('class')
 p.locator('#qfo').select_option('25')
 boundary=p.locator('[data-row="3"][data-col="0"]')
 expect(boundary).to_have_text('150°')
 assert 'brown' in boundary.get_attribute('class')
 style=lambda el:el.evaluate("e=>['backgroundColor','color','fontWeight','borderTopColor'].map(k=>getComputedStyle(e)[k])")
 before=style(boundary);boundary.click();after=style(boundary)
 assert before[:3]==after[:3] and before[3]!=after[3]
 p.locator('#qfo').select_option('30')
 expect(p.locator('[data-row="10"][data-col="0"]')).to_contain_text('10800°超范围')
 legend_x=p.locator('.legend').bounding_box()['x']
 p.locator('.scroll').evaluate('e=>e.scrollLeft=110')
 assert p.locator('.legend').bounding_box()['x']==legend_x
 cell=p.locator('[data-row="4"][data-col="3"]');expect(cell).to_have_text('27°');cell.click()
 p.locator('.scroll').evaluate('e=>e.scrollLeft=110');left=p.locator('.scroll').evaluate('e=>e.scrollLeft')
 p.locator('#qfs').select_option('60');assert p.locator('.scroll').evaluate('e=>e.scrollLeft')==left
 expect(cell).to_have_text('27°');expect(p.locator('#detail')).to_contain_text('540°');expect(p.locator('#detail')).to_contain_text('需要相机')
 p.locator('#useCell').click();expect(p.locator('#t')).to_have_value('1/40');expect(p.locator('#fs')).to_have_value('60')
 mode('速查');p.locator('#table').select_option('快门表');cell=p.locator('[data-row="0"][data-col="1"]');expect(cell).to_have_text('1/30 s *');cell.click();p.locator('#qfs').select_option('30');expect(cell).to_have_text('1/30 s')
 p.locator('#useCell').click();expect(p.locator('#result strong')).to_have_text('1/30 s')
 ctx.set_offline(True);p.reload();expect(p.locator('#offline')).to_have_text('离线可用');p.close();p=ctx.new_page();p.goto(url)
 for m in ['速查','拍摄快门','成片快门']:mode(m)
 p.locator('#t').fill('1/40');expect(p.locator('#result strong')).to_have_text('135°');ctx.set_offline(False)
 print('PASS tables, both transfers, project-scope offline reload/reopen and calculation',flush=True)
 p.evaluate("caches.open('unrelated-test')");other=ctx.new_page();other.goto(url)
 subprocess.run([sys.executable,str(repo/'tools/release.py'),'2'],check=True)
 p.evaluate('navigator.serviceWorker.getRegistration().then(r=>r.update())')
 expect(p.locator('#update')).to_be_visible();assert p.locator('link[rel=stylesheet]').get_attribute('href').endswith('v=1')
 p.locator('#update').click();p.wait_for_function("document.querySelector('link[rel=stylesheet]').href.endsWith('v=2')")
 expect(p.locator('#offline')).to_have_text('离线可用');expect(other.locator('#update')).to_be_visible();other.locator('#update').click()
 other.wait_for_function("document.querySelector('script[type=module]').src.endsWith('v=2')")
 assert p.evaluate("caches.has('unrelated-test')")
 subprocess.run([sys.executable,str(repo/'tools/release.py'),'3'],check=True)
 (repo/'calculator.mjs').write_text('broken package')
 p.evaluate('navigator.serviceWorker.getRegistration().then(r=>r.update())');p.wait_for_function("document.querySelector('#offline').textContent.includes('失败')")
 p.reload();expect(p.locator('#offline')).to_have_text('离线可用');assert p.locator('script[type=module]').get_attribute('src').endswith('v=2')
 print('PASS explicit update, sibling tab reload, integrity failure rollback, unrelated cache preservation',flush=True)
 shutil.copyfile(source/'calculator.mjs',repo/'calculator.mjs')
 ctx2=b.new_context()
 ctx2.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw Error('disabled')}})")
 q=ctx2.new_page();q.goto(url)
 expect(q.locator('#result strong')).to_have_text('1/6 s')
 expect(q.locator('#storage')).to_contain_text('无法保存')
 ctx3=b.new_context();fresh=ctx3.new_page()
 (repo/'icons/icon-192.png').unlink()
 fresh.goto(url);expect(fresh.locator('#offline')).to_contain_text('失败')
 expect(fresh.locator('#result strong')).to_have_text('1/6 s')
 assert not errors,errors
 print('PASS storage-disabled calculation',flush=True)
 b.close()
srv.shutdown()
