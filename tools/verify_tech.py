import os as _os; ROOT=_os.path.abspath(_os.path.join(_os.path.dirname(_os.path.abspath(__file__)),'..'))  # repo root
# Fails if any component of models3d.json has no technical entry, or any field is empty/too short to be a real explanation.
import json,sys
from tech_src4 import T
m=json.load(open(ROOT+'/mobile/assets/content/models3d.json'))
ids={p['id'] for mm in m['models'] for l in mm['levels'].values() for p in l['parts']}
miss=sorted(ids-set(T)); short=[(k,f) for k,d in T.items() for f in ('what','fn','struct','how','rel','why') if len(d.get(f,''))<22]
print('parts',len(ids),'entries',len(T),'missing',miss,'short',short)
sys.exit(1 if miss or short else 0)
