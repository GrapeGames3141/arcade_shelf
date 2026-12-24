"""The page as a player gets it: no ?test, real keys and mouse, its own clock. python3 test/live.py"""
import sys, time; from sc import *
P = Page(960, 540, live=True); p = P.p
def st(): return p.evaluate('''()=>{const u=document.querySelector('.scr'); return [u?u.className:'', document.querySelector('.life .v span:last-child')?.textContent, document.querySelector('.fps')?.textContent, document.querySelector('.jour h3')?.textContent]}''')
t0 = time.time()
while time.time() - t0 < 120 and 'title' not in st()[0]: time.sleep(.3)
print('title after', round(time.time() - t0, 1), 's', st()); p.screenshot(path=SHOTS + '/live0.png')
p.click('text=New world'); time.sleep(.5); p.click('text=Free building'); p.click('text=Survival'); p.fill('input', 'My first world'); p.screenshot(path=SHOTS + '/live1.png'); p.click('text=Begin'); t0 = time.time()
while time.time() - t0 < 120 and st()[0]: time.sleep(.3)
print('in the world after', round(time.time() - t0, 1), 's', st()); time.sleep(2); p.mouse.click(480, 270); time.sleep(.5); print('mouse held:', p.evaluate('!!document.pointerLockElement'))
p.keyboard.down('KeyW'); time.sleep(3); p.mouse.move(600, 280); time.sleep(.3); p.keyboard.press('Space'); time.sleep(2); p.keyboard.up('KeyW'); p.screenshot(path=SHOTS + '/live2.png'); p.keyboard.press('Tab'); time.sleep(.6); print('bag', st()); p.screenshot(path=SHOTS + '/live3.png'); p.keyboard.press('Tab'); time.sleep(.5); print('closed', st()); p.keyboard.press('KeyB'); time.sleep(.5); print('build', st()); p.keyboard.press('Escape'); time.sleep(.5); p.keyboard.press('Escape'); time.sleep(.6); print('pause', st()); p.screenshot(path=SHOTS + '/live4.png')
if 'pause' in st()[0]: p.click('text=Save and leave'); time.sleep(3); print('left', st()); p.screenshot(path=SHOTS + '/live5.png')
print('PASS' if P.close() else 'ERRORS')
