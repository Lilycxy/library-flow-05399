"""Print designer's proofs from the branch register using exact rational coordinates.
Usage: python inputs/press.py [new output directory]
"""
from pathlib import Path
import sys, json
from fractions import Fraction as F
from html import escape

base = Path(__file__).resolve().parent
dest = Path(sys.argv[1]) if len(sys.argv)>1 else base/"proofs"
register = json.loads((base/"register.json").read_text(encoding="utf-8-sig"))
tags = {d["id"]: d for d in register["branches"]}
keys = sorted(tags)
rows = register["rows"]
ink = "#172f2c"
paper = "#faf9f4"
soft = "#526663"
font = 'Arial,Microsoft YaHei,PingFang SC,sans-serif'


def read(month, cross):
    # First sort by revision, then collapse batches, even across months.
    live = {line[0]:line for line in sorted(rows, key=lambda x:x[1])}
    data = [line for line in live.values() if line[2]==month]
    counts = {x+y:sum(b[5] for b in data if b[6]=="in" and b[3]==x and b[4]==y
                      and (not cross or x!=y)) for x in keys for y in keys}
    opened = sum(b[5] for b in data if b[6]=="open")
    total = sum(b[5] for b in data if b[6]=="in")
    return counts, opened, total


def layout(month, cross, w):
    table, pending, returned = read(month, cross)
    sides = [{t:sum(n for k,n in table.items() if k[i]==t) for t in keys} for i in (0,1)]
    order = [sorted(keys, key=lambda k:(-col[k],k)) for col in sides]
    total = sum(table.values())
    # Units in svg px. A blank series keeps empty slots at a 1/5 pitch.
    small = w < 680
    x = 65 if small else 148
    b = 7 if small else 10
    step = F(308, total) if total else F(0)
    space = F(28) if total else F(448,5)
    def node(side,t):
        col = order[side]
        prev = col[:col.index(t)]
        top = 48 + space*len(prev) + step*sum(sides[side][u] for u in prev)
        return top, step*sides[side][t]
    def fmt(x):
        return f"{float(x):.5f}".rstrip("0").rstrip(".")
    def point(x,y):
        return fmt(x)+" "+fmt(y)
    svg = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="520" viewBox="0 0 {w} 520" font-family="{font}">',
           f'<rect width="{w}" height="520" fill="{paper}"/>']
    def label(x,y,s,anchor,size,color=ink,weight=400):
        svg.append(f'<text x="{fmt(x)}" y="{fmt(y)}" text-anchor="{anchor}" font-size="{size}" fill="{color}" font-weight="{weight}">{escape(s)}</text>')
    label(0,19,"借出馆","start",13,soft,700)
    label(w,19,"归还馆","end",13,soft,700)
    svg.append(f'<path d="M{x} 14H{w-x}m-6 -4 6 4-6 4" fill="none" stroke="#a7b5ac" stroke-width="1.2"/>')
    channels = {}
    rail = [x, w-x]
    handles = [x+F(43,100)*(w-2*x), w-x-F(43,100)*(w-2*x)]
    for left in order[0]:
        for right in order[1]:
            pair = left+right
            amount = table[pair]
            if amount==0:
                continue
            li = order[0].index(left)
            ri = order[1].index(right)
            a = node(0,left)[0] + step*sum(table[left+y] for y in order[1][:ri])
            b0 = node(1,right)[0] + step*sum(table[x+right] for x in order[0][:li])
            h = step*amount
            points = [point(rail[0],a),point(handles[0],a),point(handles[1],b0),point(rail[1],b0),
                      point(rail[1],b0+h),point(handles[1],b0+h),point(handles[0],a+h),point(rail[0],a+h)]
            d = "M{} C{} {} {} L{} C{} {} {} Z".format(*points)
            svg.append(f'<path d="{d}" fill="{tags[left]["ink"]}" fill-opacity="0.54" stroke="{paper}" stroke-width="0.85"/>')
            channels[pair] = [amount, float(a), float(b0), float(h)]
    nodes = {}
    for side in [0,1]:
        for t in order[side]:
            top, height = node(side,t)
            mid = top + height/2
            count = sides[side][t]
            nodes["LR"[side]+t] = [count, float(top), float(height)]
            start = x-b if not side else w-x
            fill=tags[t]["ink"] if count else "#96a69d"
            svg.append(f'<rect x="{start}" y="{fmt(top if count else top-1)}" width="{b}" height="{fmt(height) if count else 2}" fill="{fill}"/>')
            if small:
                align = "end" if not side else "start"
                pos = x-b-9 if not side else w-x+b+9
                label(pos,mid-2,tags[t]["name"],align,14,ink,700)
                label(pos,mid+13,f"{count:,}",align,12,soft)
            else:
                label(w-x+b+16 if side else 0,mid+6,tags[t]["name"],"start",17,ink,700)
                label(w if side else x-b-16,mid+5,f"{count:,}","end",16,soft)
    result = dict(month=month,cross=cross,total=total,pending=pending,returned=returned,
                  matrix=table,order=order,channels=channels,nodes=nodes)
    svg.append("</svg>")
    return "\n".join(svg)+"\n",result


if __name__ == "__main__":
    dest.mkdir(parents=True,exist_ok=True)
    results = {}
    for month in ("09","10"):
        for cross in (False,True):
            name = month + ("-other" if cross else "-all")
            for width in (1120,358):
                svg, results[name] = layout(month,cross,width)
                (dest/f"{name}-{width}.svg").write_bytes(svg.encode("utf-8"))
            v = results[name]
            print(name,v["total"],v["pending"],v["order"])
    (dest/"coordinates.json").write_bytes((json.dumps(results,ensure_ascii=False,indent=2)+"\n").encode("utf-8"))
