from pathlib import Path
import os
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
def main():
  with sync_playwright() as p:
    browser=p.chromium.launch(**({'executable_path':os.environ['CHROMIUM_PATH']} if os.environ.get('CHROMIUM_PATH') else {}), args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1440,'height':1000},device_scale_factor=1)
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.route('https://www.cbr-xml-daily.ru/**',lambda route:route.abort())
    page.goto((ROOT/'web'/'index.html').as_uri())
    page.locator('#result').wait_for()
    assert page.locator('#result').inner_text()=='18\u202f351\u202f648,35'
    assert page.locator('#from option').count()==20
    page.screenshot(path='/tmp/aurum_desktop.png',full_page=True)
    page.click('#fromTrigger')
    assert page.locator('#fromOptions [role="option"]').count()==20
    page.fill('#fromSearch','USD')
    assert page.locator('#fromOptions [role="option"]').count()==1
    page.press('#fromSearch','Enter')
    page.click('#toTrigger')
    page.fill('#toSearch','Российский')
    page.locator('#toOptionRUB').click()
    assert page.locator('#to').input_value()=='RUB' 
    page.fill('#amount','1 000 000,50')
    assert page.locator('#result').inner_text()=='83\u202f500\u202f041,75'
    page.click('#swap')
    assert page.locator('#from').input_value()=='RUB'
    assert page.locator('#to').input_value()=='USD'
    assert page.locator('#result').inner_text()=='11\u202f976,05'
    page.fill('#amount','-5')
    assert page.locator('#amount').get_attribute('aria-invalid')=='true'
    page.click('[data-amount="50000000"]')
    assert '50' in page.locator('#amount').input_value()
    page.click('#saveCalc')
    assert 'RUB → USD' in page.locator('#historyList').inner_text()
    page.click('#clearHistory')
    assert 'Пока нет' in page.locator('#historyList').inner_text()
    page.click('[data-page="about"]')
    assert page.locator('#about').is_visible()
    assert page.locator('#aboutTitle').inner_text()=='Искусство точности.'
    assert 'Виталий Шмулев' in page.locator('.about-author h2').inner_text()
    page.screenshot(path='/tmp/aurum_about.png',full_page=True)
    page.click('[data-page="converter"]')
    assert page.locator('#converter').is_visible()
    page.click('#openRadar')
    assert page.locator('.radar-row').count()==20
    page.fill('#radarSearch','CHF')
    assert page.locator('.radar-row').count()==1
    page.locator('.radar-row').click()
    assert page.locator('#to').input_value()=='CHF'
    page.click('#openRadar')
    mobile=browser.new_page(viewport={'width':390,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True)
    mobile.route('https://www.cbr-xml-daily.ru/**',lambda route:route.abort())
    mobile.goto((ROOT/'web'/'index.html').as_uri())
    mobile.screenshot(path='/tmp/aurum_mobile.png',full_page=True)
    assert mobile.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
    # Fresh API success simulated using representative source response.
    fresh=browser.new_page(viewport={'width':1280,'height':900})
    import json
    codes=['USD','EUR','CNY','GBP','TRY','AED','CHF','CAD','JPY','AUD','INR','SGD','HKD','KRW','KZT','SAR','SEK','NOK','THB']
    payload={'Date':'2026-12-28T11:30:00+03:00','Valute':{c:{'Nominal':1,'Value':10,'Previous':9} for c in codes}}
    fresh.route('https://www.cbr-xml-daily.ru/**',lambda route: route.fulfill(status=200,content_type='application/json',headers={'Access-Control-Allow-Origin':'*'},body=json.dumps(payload)))
    fresh.goto((ROOT/'web'/'index.html').as_uri())
    fresh.get_by_text('Котировки обновлены').wait_for(timeout=10000)
    assert fresh.locator('#rateDate').inner_text()=='28.12.2026'
    assert fresh.locator('#result').inner_text()=='5\u202f000\u202f000,00'
    assert not errors,errors
    browser.close()
    print('Browser checks passed: desktop, mobile, 20 currencies, conversion, reverse, validation, about, simulated API success, offline fallback.')
if __name__=='__main__':main()
