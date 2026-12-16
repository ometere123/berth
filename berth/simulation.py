"""Seeded, offline discrete-event queue simulation. Never contacts providers."""
import heapq
import random


def simulate(*, arrivals, servers, duration, deadline, seed=0, outage=(), failure_probability=0, retry_limit=0, backoff=1):
    if type(servers) is not int or not 1 <= servers <= 100: raise ValueError('invalid server count')
    if type(duration) is not int or duration <= 0 or type(deadline) is not int or deadline <= 0: raise ValueError('invalid timing')
    if type(retry_limit) is not int or not 0 <= retry_limit <= 10 or type(backoff) is not int or backoff < 0 or not 0 <= failure_probability <= 1: raise ValueError('invalid retry policy')
    if len(arrivals)>10000 or any(type(t) is not int or t < 0 for t in arrivals): raise ValueError('invalid arrivals')
    if any(type(a) is not int or type(b) is not int or a < 0 or a >= b for a,b in outage): raise ValueError('invalid outage')
    rng=random.Random(seed); free=list(range(servers)); heapq.heapify(free)
    events=[]; waiting=[]; seq=0; results={}; attempts=0
    for i,t in enumerate(arrivals): heapq.heappush(events,(t,1,i,0))
    # Finish events sort before arrivals at the same time.
    while events:
        t,kind,job,attempt=heapq.heappop(events)
        if kind == 0:
            heapq.heappush(free,attempt) # attempt is server id on completion
        else:
            heapq.heappush(waiting,(t,job,attempt))
        while free and waiting:
            ready,job,attempt=heapq.heappop(waiting)
            start=max(t,ready)
            # A provider outage delays starting a request. This is an assumption,
            # not a claim about jobs already running when an outage begins.
            for begin,end in sorted(outage):
                if begin <= start < end: start=end
            if start > t:
                heapq.heappush(events,(start,1,job,attempt)); continue
            server=heapq.heappop(free); finish=start+duration; attempts+=1
            heapq.heappush(events,(finish,0,job,server))
            if rng.random() < failure_probability:
                if attempt < retry_limit:
                    heapq.heappush(events,(finish+backoff,1,job,attempt+1))
                else: results[job]={'outcome':'FAILED','finished':finish,'wait':start-arrivals[job]}
            else: results[job]={'outcome':'SUCCEEDED','finished':finish,'wait':start-arrivals[job]}
    succeeded=sum(v['outcome']=='SUCCEEDED' for v in results.values())
    missed=sum(v['finished'] > arrivals[k]+deadline for k,v in results.items())
    return {'mode':'SIMULATION','seed':seed,'jobs':len(arrivals),'succeeded':succeeded,'failed':len(arrivals)-succeeded,'missed_deadlines':missed,'attempts':attempts,'retry_overhead':attempts-len(arrivals),'results':results,'note':'Synthetic scenario under stated assumptions; no inference or capacity guarantee.'}
