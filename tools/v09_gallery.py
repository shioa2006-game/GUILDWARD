"""納品PNGの同一倍率・足元比較。上が待機、下がシートの発動フレーム。"""
import json
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
PACK = ROOT/'assets/spritestack/gw30-v1'
OUT = ROOT/'verification/v09'
assets = json.loads((PACK/'catalog.js').read_text(encoding='utf8').split(' = ',1)[1].rstrip(';\n'))['assets']

def strip(ids, filename):
    card_w,card_h=82,112
    canvas=Image.new('RGB',(card_w*5,card_h*((len(ids)+4)//5)), '#353740')
    draw=ImageDraw.Draw(canvas)
    for i,aid in enumerate(ids):
        x=(i%5)*card_w+card_w//2
        top=(i//5)*card_h
        for y,name in [(top+43,'breathe'),(top+90,'attack')]:
            c=assets[aid]['clips'][name]
            col=c.get('events',[{'frame':0}])[0]['frame'] if name=='attack' else 0
            w,h=c['cell'];ax,ay=c['anchor'];row=1
            with Image.open(PACK/c['png']) as sheet:
                cell=sheet.crop((col*w,row*h,(col+1)*w,(row+1)*h))
            draw.polygon([(x-16,y),(x,y-8),(x+16,y),(x,y+8)],fill='#737580')
            canvas.paste(cell,(x-ax,y-ay),cell)
        draw.text((x,top+102),aid,anchor='mm',fill='#fff3c9')
    canvas.resize((canvas.width*2,canvas.height*2),Image.Resampling.NEAREST).save(OUT/filename,optimize=True)

if __name__=='__main__':
    strip(['rico','gard','sena','tobi','nagi'],'adventurers.png')
    strip(['goblin','raider','archer','bat','slime','wisp','golem','snowgob','wolf','icegolem'],'enemies.png')
