"""Private Sites source-snapshot writer. Credentials enter hidden stdin only."""
import sys,json,urllib.request,urllib.error,termios
payload_path=sys.argv[1]
old=termios.tcgetattr(sys.stdin);new=termios.tcgetattr(sys.stdin);new[3]&=~termios.ECHO;termios.tcsetattr(sys.stdin,termios.TCSANOW,new)
print('Ready for private Site service access on hidden stdin',flush=True)
try:config=json.loads(sys.stdin.readline())
finally:termios.tcsetattr(sys.stdin,termios.TCSANOW,old)
h={'Content-Type':'application/json','OAI-Sites-Authorization':'Bearer '+config['service']}
url=config['url']+'/api/sync'
def call(data=None):
 req=urllib.request.Request(url,headers=h,method='PUT' if data is not None else 'GET',data=json.dumps(data).encode() if data is not None else None)
 with urllib.request.urlopen(req,timeout=60) as r:return json.load(r)
try:
 before=call();data=json.load(open(payload_path))
 # Caller must retain the revision read while preparing the snapshot.
 if data['expectedRevision']!=before['revision']:raise RuntimeError('Revision conflict; reread sources/snapshot before merging')
 result=call(data);after=call()
 assert after['revision']==result['revision']
 assert all(after[k]==v for k,v in data.items())
 print(json.dumps({'verified':True,'revision':after['revision'],'records':len(after['records']),'gaps':len(after['gaps']),'checkedAt':after['checkedAt']}),flush=True)
except urllib.error.HTTPError as e:
 print(json.dumps({'error_status':e.code,'body':e.read().decode()[:500]}));sys.exit(1)
