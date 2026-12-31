"""tools/skill-notes.txt + 게임 원문(texts.json) -> src/catalog/skill-notes.js. 메모는 원문의 지문에 묶이므로 원문이 바뀌면 게임은 원문을 그대로 보여 준다."""
import json,re,sys
norm=lambda s:re.sub(r'\s+([.,:])',r'\1',re.sub(r'\s*·\s*','·',re.sub(r'\s{2,}',' ',re.sub(r'(-?\d+)\.5(?=(?:개 분량|개|E|에너지|\s*(?:제거|획득|지불|버림)))',r'\1½',s)))).strip()
def fp(s):
    h=2166136261
    for b in norm(s).encode('utf-16-le'): h=((h^b)*16777619)&0xffffffff
    return format(h,'08x')
T={};name={}
for c in json.load(open(sys.argv[1])):
    i=c['id']
    if c.get('rules'):
        T[i+'.t']=' '.join(c['rules']); T[i+'.u']=c['rules'][0]
    elif c['trait'] and c['trait']!='없음.': T[i+'.t']=c['trait']
    for n,(k,d) in enumerate(c['skills']): T[f'{i}.{n}']=d
    if c.get('plusTrait'): T[i+'.pt']=c['plusTrait']
    for k,d in c.get('plus') or []:
        if d:
            n=next(n for n,(key,_) in enumerate(c['skills']) if key==k)
            T[f'{i}.p{n}']=d
    name[i]=c['name']
N={};k=None
for l in open('tools/skill-notes.txt',encoding='utf8').read().split('\n'):
    if l.startswith('#') or not l.strip(): continue
    if re.fullmatch(r'\w+\.(p?t|u|p?\d+)',l): k=l; assert k not in N,k; N[k]=[]
    else: N[k].append(l)
print('메모 없음',[k for k in T if k not in N],'원문 없음',[k for k in N if k not in T])
num=lambda s:set(re.findall(r'\d+',s))
for k,v in N.items():
    if k not in T: continue
    t=T[k]; j='\n'.join(v); lost=num(t)-num(j); new=num(j)-num(t)
    if lost or new: print(k,'| 원문에만',lost or '-','| 메모에만',new or '-','|',t[:110])
out={}
for k,v in N.items():
    if k in T: out[fp(T[k])]=('\n'.join(v),k,name[k.split('.')[0]])
open('src/catalog/skill-notes.js','w',encoding='utf8').write('// tools/skill-notes.txt 에서 만든 파일. 고칠 때는 그 파일을 고치고 tools/skill-notes.py 를 돌린다.\nexport const SKILL_NOTES = {\n'+''.join(f'  "{h}": {json.dumps(t,ensure_ascii=False)}, // {n} {k}\n' for h,(t,k,n) in out.items())+'};\n')
print(len(N),'->',len(out))
