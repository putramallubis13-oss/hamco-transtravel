import json, sys, subprocess, time, os
from playwright.sync_api import sync_playwright
DIST=sys.argv[1]; OUT='/home/claude/scratch/shots'
srv=subprocess.Popen(['python3','-m','http.server','8765','-d',DIST],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
errors=[]
def check(cond,msg):
    print(('PASS ' if cond else 'FAIL ')+msg)
    if not cond: errors.append(msg)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':360,'height':740},device_scale_factor=2,accept_downloads=True)
    pg=ctx.new_page(); pg.on('pageerror',lambda e: errors.append('JS '+str(e)))
    D='2026-12-24'
    pg.goto(f'http://localhost:8765/#/d/{D}'); pg.wait_for_selector('.trip-card')
    check(pg.locator('.trip-card').count()==4,'4 trip cards')
    pg.screenshot(path=f'{OUT}/1-home.png')
    pg.locator('.trip-card').nth(0).click()
    pg.locator('.choice:has-text("Hiace")').click(); pg.locator('.choice:has-text("Rahmad")').click()
    pg.click('button:has-text("Simpan")'); pg.wait_for_selector('.seatmap')
    check(pg.locator('.seat.free').count()==9,'hiace 9 free seats')
    pg.click('[data-seat="1"]'); pg.fill('input[name=name]','Ani & Budi'); pg.fill('input[name=phone]','+62 812-3456-7890'); pg.click('button[type=submit]')
    pg.wait_for_selector('.saved'); pg.screenshot(path=f'{OUT}/3-saved.png'); pg.click('[data-close]')
    pg.click('[data-seat="4"]'); pg.fill('input[name=name]','Citra'); pg.fill('input[name=phone]','0812'); pg.click('button[type=submit]')
    check('tidak valid' in pg.locator('#toast').inner_text(),'phone invalid toast'); pg.fill('input[name=phone]','081300000002'); pg.click('button[type=submit]'); pg.wait_for_selector('.saved'); pg.click('[data-close]')
    pg.screenshot(path=f'{OUT}/2-seatmap.png')
    pg.reload(); pg.wait_for_selector('.seatmap')
    check(pg.locator('.seat.taken').count()==2,'bookings persist after reload')
    # CAR_BUSY
    pg.goto(f'http://localhost:8765/#/d/{D}'); pg.wait_for_selector('.trip-card'); pg.locator('.trip-card').nth(2).click()
    pg.locator('.choice:has-text("Hiace")').click(); pg.locator('.choice:has-text("Saka")').click(); pg.click('button:has-text("Simpan")')
    check('Mobil ini sudah dipakai' in pg.locator('#toast').inner_text(),'CAR_BUSY toast')
    pg.locator('.choice:has-text("Hyundai")').click(); pg.click('button:has-text("Simpan")'); pg.wait_for_selector('.seatmap')
    check(pg.locator('.seat.free').count()==7,'hyundai 7 seats')
    pg.screenshot(path=f'{OUT}/4-hyundai.png')
    # move seat 1 -> 5 on first trip
    pg.goto(f'http://localhost:8765/#/d/{D}'); pg.locator('.trip-card').nth(0).click(); pg.wait_for_selector('.seatmap')
    pg.click('[data-seat="1"]'); pg.click('[data-move]'); pg.select_option('select[name=seat]','5'); pg.screenshot(path=f'{OUT}/5-move.png'); pg.click('button:has-text("Pindahkan")')
    pg.wait_for_selector('[data-seat="5"].taken'); check(pg.locator('[data-seat="1"].free').count()==1,'moved 1->5')
    # manifest text via clipboard fallback? just check share click no error
    # cancel
    pg.click('[data-seat="5"]'); pg.click('[data-del]'); pg.click('[data-yes]'); pg.wait_for_selector('[data-seat="5"].free')
    check(pg.locator('.seat.taken').count()==1,'cancel frees seat')
    # backup export & restore
    pg.goto('http://localhost:8765/#/backup'); pg.wait_for_selector('[data-now]')
    with pg.expect_download() as d: pg.click('[data-now]')
    path=d.value.path(); data=open(path).read(); check(json.loads(data)['app']=='hamco-trans','backup file exported')
    pg.screenshot(path=f'{OUT}/6-backup.png')
    # wipe then restore
    pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_selector('[data-file]',state='attached')
    bad='/home/claude/scratch/bad.json'; open(bad,'w').write('hello')
    pg.set_input_files('[data-file]',bad); check('bukan cadangan' in pg.locator('#toast').inner_text(),'bad file rejected')
    check(json.loads(pg.evaluate("localStorage.getItem('hamco-state')") or '{"bookings":[]}')['bookings']==[],'data unchanged after bad file')
    pg.set_input_files('[data-file]',path); pg.click('[data-yes]')
    st=json.loads(pg.evaluate("localStorage.getItem('hamco-state')")); check(len(st['bookings'])==1 and st['bookings'][0]['name']=='Citra','restore replaces data')
    # share reminder banner
    pg.goto('http://localhost:8765/#/'); pg.wait_for_selector('.trip-card')
    check(pg.locator('.banner').count()==1,'share reminder banner shown (never shared)')
    st['meta']['lastShareBackup']='2020-01-01T00:00:00.000Z'; pg.evaluate("s=>localStorage.setItem('hamco-state',s)",json.dumps(st)); pg.reload(); pg.wait_for_selector('.trip-card')
    check(pg.locator('.banner').count()==1,'banner when 31+ days')
    from datetime import datetime,timezone
    st['meta']['lastShareBackup']=datetime.now(timezone.utc).isoformat(); pg.evaluate("s=>localStorage.setItem('hamco-state',s)",json.dumps(st)); pg.reload(); pg.wait_for_selector('.trip-card')
    check(pg.locator('.banner').count()==0,'no banner when recent')
    pg.screenshot(path=f'{OUT}/0-today.png')
    # restore picker accepts any file (WhatsApp/Drive may save backups as text/plain)
    pg.goto('http://localhost:8765/#/backup'); pg.wait_for_selector('[data-file]',state='attached')
    check(pg.get_attribute('[data-file]','accept') in (None,''),'restore input not filtered by type')
    # malformed trip hash does not blank the screen
    pg.goto('http://localhost:8765/#/trip/%E0%A4%A'); pg.wait_for_timeout(300)
    check(pg.locator('.trip-card').count()==4,'bad hash falls back to home')
    # corrupt stored data: warning + sent to backup screen
    pg.evaluate("localStorage.setItem('hamco-state','{broken')"); pg.goto('http://localhost:8765/#/'); pg.reload(); pg.wait_for_timeout(500)
    check('rusak' in pg.locator('#toast').inner_text(),'corrupt data warning')
    check(pg.locator('[data-file]').count()==1,'corrupt data opens backup screen')
    b.close()
finally:
  srv.kill()
print('ERRORS:',errors)
sys.exit(1 if errors else 0)
