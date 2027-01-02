import sys,os
sys.path.insert(0,'..')
from bridge import LocalBoard
import urllib.request as http,time
from playwright.sync_api import sync_playwright
board=LocalBoard()
try:
 try:
  http.urlopen('http://'+board.host+'/frame')
  raise AssertionError('unsecured')
 except http.HTTPError as e: assert e.code==403
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox','--disable-gpu'])
  a=b.new_page()
  errors=[]
  a.on('pageerror',lambda e:errors.append(str(e)))
  a.goto(board.url)
  def frame():
   board.update("s",{"m":"가상 회원"},{"m":(time.monotonic(),145)})
   a.wait_for_timeout(600)
  frame()
  a.get_by_text('수업 시작',exact=True).click()
  frame()
  print(errors,a.inner_text('#screen')[:160])
  assert '145' in a.inner_text('#screen') and '기준 미설정' in a.inner_text('#screen')
  a.locator('input').fill("190");a.locator("input").press('Tab')
  frame();assert 'Z3' in a.inner_text('#screen')
  board.update("s",{"m":"가상 회원"},{"m":(time.monotonic()-6,145)})
  a.wait_for_timeout(620);assert '신호 대기' in a.inner_text('#screen')
  board.update(None,{},{});a.wait_for_timeout(660)
  assert a.is_hidden('#tv') and not a.inner_text('#screen')
  assert not errors,errors
  b.close()
finally: board.close()