from pathlib import Path
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox','--disable-gpu'])
 a=b.new_page(viewport={"width":1600,"height":1160})
 errs=[]
 a.on("pageerror",lambda e:errs.append(str(e)))
 a.goto(Path('preview.html').resolve().as_uri())
 for i,name in enumerate(['Gentle','Bomb']):
  a.select_option('#kind',index=i)
  a.locator('#tv').screenshot(path=f'NTAC-{name}-TV2.png')
  a.evaluate('switchPage(1);jump(1830)')
  a.locator('#tv').screenshot(path=f'{name}-guide.png')
  a.evaluate('switchPage(0)')
  for t in [240,651,720,753,815,865,1800,2400]:
   a.evaluate(f'jump({t})')
   assert a.locator('.card').count()==6
   assert not any(x in a.inner_text('#screen') for x in ['회복','목표','전력','초 후','반복','Block'])
   assert a.locator('.zone').count()==6
   assert a.evaluate('[...document.querySelectorAll(".card")].every(n=>n.scrollWidth<=n.clientWidth+1&&n.scrollHeight<=n.clientHeight+1)')
  a.evaluate('jump(820);missing=true;render()')
  assert '신호 대기' in a.locator('.card').nth(2).inner_text()
  a.evaluate('missing=false;render()')
 for w in [375,390,430]:
  a.set_viewport_size({"width":w,"height":844})
  for j in [0,1]:
   a.select_option('#kind',index=j)
   a.evaluate('switchPage(2)')
   assert a.evaluate('document.documentElement.scrollWidth<=innerWidth')
   if w==390:
    a.locator('article section:last-child').evaluate("node=>node.style.display='none'")
    a.locator("article").screenshot(path=f'NTAC-Report-{j}.png')
    a.locator('article section:last-child').evaluate("node=>node.style.display=''")
   a.check('#consent')
   assert a.inner_text('#result')=='저장 완료'
   a.uncheck('#consent')
   assert a.inner_text('#result')=='삭제 완료'
   a.evaluate('switchPage(3);scenario=1;render()')
   assert a.evaluate('document.documentElement.scrollWidth<=innerWidth')
   if j==0:
    a.get_by_text('후보로 선택',exact=True).click()
    assert '4:57' in a.inner_text('main')
    a.locator('summary').click()
    a.locator('input[name=actual0]').fill('')
    a.get_by_text('다시 계산',exact=True).click()
    assert '변경 보류' in a.inner_text('main')
    a.evaluate('userRows={};render()')
 assert not errs,errs
 print("TV, mobile, storage, coach UI passed")
 b.close()
