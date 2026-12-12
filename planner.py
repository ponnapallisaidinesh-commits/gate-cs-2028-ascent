from curriculum import *
states=['Not started','In progress','Completed','Needs revision','Skipped']
def minutes(day,p):
    return int(p.get('minutes') or (120 if day<'2027-03' else 180 if day<'2027-07' else 210 if day<'2027-12' else 240))
def review_queue(data):
    intervals=set(map(int,data.get('settings',{}).get('intervals','1,7,21,45').split(',')))
    due={}
    for i,day in data.get('finished',{}).items():
        for n in intervals:
            due[f'{i}-{n}']=(str(date.fromisoformat(day)+timedelta(days=n)),i)
    for key,v in data.get('records',{}).items():
        if v['kind']=='Practice' and v.get('Result')!='Correct':
            due[key]=(str(date.fromisoformat(v['date'])+timedelta(days=1)),v['topic'])
    return sorted((day,k,i) for k,(day,i) in due.items() if k not in data.get('reviews',{}))

def plan(data,today):
    from collections import deque
    p=data.get('settings',{})
    exam=date.fromisoformat(p.get('exam','2028-02-05'))
    status=data.get('status',{})
    done={k for k,v in status.items() if v['state']==states[2]}
    result={}
    def slot(d,key,i,label,n):
        result.setdefault(str(d),[]).append(dict(id=key,topic=i,label=label,minutes=n,state=status.get(key,{}).get('state',states[0])))
    for k in sorted(done):
        v=status[k]
        slot(v['date'],k,v['topic'],v['label'],v['minutes'])
    queue=deque((f'{i}.{a}',i,label,n) for i in core for a,label,n in [('a','Learn',60),('b','Recall',30),('c','Apply',60),('d','Consolidate',30)] if f'{i}.{a}' not in done)
    reviews=deque(review_queue(data))
    routines=deque()
    mocks=deque()
    core_end=max((v['date'] for v in status.values() if v['id'] in done and '.' in v['id']),default=str(START))
    d=START
    while d<exam:
        day=str(d)
        j=(d-START).days
        budget=max(0,minutes(day,p)-sum(v['minutes'] for v in result.get(day,[])))
        anchors=data.get('anchors',{}).get(day,{})
        if d<today and not anchors:
            anchors=data.get('forecast',{}).get(day,{})
        focus=anchors.get('focus',queue[0][1] if queue else core[j%len(core)])
        for label,i,n in [('Practice · 3 PYQs',focus,20),('Aptitude',ga[j%len(ga)],10)]:
            k=day+label
            if k not in done:
                routines.append((k,status.get(k,{}).get('topic',i),label,n))
        if (anchors.get('mock') or (not queue and day>core_end and d.weekday()==6 and minutes(day,p)>=180)) and day+'Full mock' not in done:
            mocks.append((day+'Full mock',focus,'Full mock',180))
        if d>=today:
            def take(task):
                nonlocal budget
                slot(day,*task)
                budget-=task[-1]
            if mocks and budget>=180:
                take(mocks.popleft())
            # Reserve the next prerequisite block. Reviews outrank routine practice.
            reserve=queue[0][-1] if queue and budget>=queue[0][-1] else 0
            while reviews and reviews[0][0]<=day and budget-reserve>=10:
                due,k,i=reviews.popleft()
                take(('review:'+k,i,'Spaced revision',10))
            reserved=min(budget-reserve,sum(v[-1] for v in list(routines)[:2]))
            while queue and queue[0][-1]<=budget-reserved:
                take(queue.popleft())
            while routines and routines[0][-1]<=budget:
                take(routines.popleft())
            if budget and day+'Timed review' not in done:
                take((day+'Timed review',focus,'Timed review',budget))
        d+=timedelta(days=1)
    return dict(sorted(result.items())),len(queue)+len(routines)+len(mocks)+len(reviews)

def anchor_history(data,days,through):
    for day,snapshot in data.get('forecast',{}).items():
        if day<str(through):
            data.setdefault('anchors',{}).setdefault(day,snapshot)
    for day,rows in days.items():
        if day>str(through):break
        if not rows:continue
        focus=next((r for r in rows if r['id']==day+'Practice · 3 PYQs'),rows[0])
        data.setdefault('anchors',{}).setdefault(day,dict(focus=focus['topic'],mock=any(v['id']==day+'Full mock' for v in rows)))

def completed(data):
    s=data.get('status',{})
    return {i for i in core if all(s.get(i+'.'+c,{}).get('state')==states[2] for c in 'abcd')}|{v['topic'] for v in s.values() if v['topic'] in ga and v['state']==states[2]}

def forecast(data,today):
    future={}
    for day,rows in plan(data,today)[0].items():
        if day<=str(today):continue
        for v in rows:
            if v['label'] in ['Practice · 3 PYQs','Full mock']:
                snapshot=future.setdefault(v['id'][:10],{})
                snapshot['focus']=v['topic']
                if v['label']=='Full mock':snapshot['mock']=True
    data['forecast']=future
