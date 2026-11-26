from pathlib import Path
import json
from PIL import Image, ImageChops, ImageStat

root = Path(__file__).resolve().parent/'evidence/compare'
results = []
for original in sorted(root.glob('*-original.png')):
    name = original.name.removesuffix('-original.png')
    a,b = (Image.open(root/f'{name}-{suffix}.png').convert('RGB') for suffix in ['original','adapter'])
    assert a.size == b.size
    delta = ImageChops.difference(a,b)
    channels = delta.split()
    largest = ImageChops.lighter(ImageChops.lighter(*channels[:2]), channels[2])
    maximum = largest.getextrema()[1]
    over = sum(largest.histogram()[9:]) / (a.width*a.height)
    results.append(dict(view=name,width=a.width,height=a.height,meanAbsoluteDifference=ImageStat.Stat(delta).mean,
                        maxChannelDifference=maximum,fractionPixelsOver8=over))
    assert a.getextrema()[0][1]-a.getextrema()[0][0]>80
assert len(results)==4
print(json.dumps(results,indent=2))
(root/'pixels.json').write_text(json.dumps(results,indent=2)+'\n')
assert all(item['fractionPixelsOver8']<.01 for item in results), 'Investigate divergent A/B renders'
