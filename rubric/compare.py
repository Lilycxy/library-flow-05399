"""Compare independent press proofs and the live SVG in a single rasterizer."""
from pathlib import Path
import sys,json
from PIL import Image,ImageChops,ImageStat
root=Path(sys.argv[1] if len(sys.argv)>1 else "check-results")
results=[]
for width in [1120,358]:
    for mode in ["10-other","10-all","09-other","09-all"]:
        tag=f"{mode}-{width}"
        with Image.open(root/f"{tag}-actual.png") as a, Image.open(root/f"{tag}-target.png") as b:
            assert a.size==b.size==(width,520),(a.size,b.size,tag)
            diff=ImageChops.difference(a.convert("RGB"),b.convert("RGB"))
        x=148 if width==1120 else 65
        for name,x0,x1 in (("left",0,x),("bands",x,width-x),("right",width-x,width)):
            region=diff.crop((x0,0,x1,520))
            mean=sum(ImageStat.Stat(region).mean)/3
            channels=region.split()
            peak=ImageChops.lighter(ImageChops.lighter(channels[0],channels[1]),channels[2])
            fraction=sum(peak.histogram()[33:])/((x1-x0)*520)
            results.append(dict(plate=tag,area=name,mae=round(mean,6),pctOver32=round(100*fraction,6),
                                ok=mean<=3 and fraction<=0.025))
(root/"pixels.json").write_bytes((json.dumps(results,indent=2)+"\n").encode("utf-8"))
for r in sorted(results,key=lambda r:-r["mae"])[:4]: print(r)
assert len(results)==24 and all(row["ok"] for row in results)
print("Matched 8 pairs and 24 regions")
