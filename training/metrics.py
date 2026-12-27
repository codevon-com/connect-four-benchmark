def rate(rows, predicate):
    hits = sum(bool(predicate(r)) for r in rows)
    return dict(hits=hits, n=len(rows), rate=hits/len(rows) if rows else None)


def metrics(rows):
    usable = [r for r in rows if r['best']>=0]
    optimal = lambda r: r['choice'] in r['optimal']
    return dict(accuracy=rate(usable, optimal), blunder=rate(usable, lambda r:not optimal(r)),
                win=rate([r for r in usable if r['best']==1],optimal),
                draw=rate([r for r in usable if r['best']==0],optimal),
                immediate=rate([r for r in rows if r['immediate']],lambda r:r['choice'] in r['immediate']),
                block=rate([r for r in rows if r['block'] is not None],lambda r:r['choice']==r['block']),
                invalid=rate(rows,lambda r:r['scores'][r['raw']]==-100),
                fastest=rate([r for r in usable if r['best']==1],lambda r:r['scores'][r['choice']]==max(r['scores'])),
                lost=len(rows)-len(usable),
                **{key:{v:rate([r for r in usable if r[key]==v],optimal)
                        for v in sorted(set(r[key] for r in rows))} for key in ['stage','difficulty']})


