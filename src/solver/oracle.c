/*
 * AGPL-3.0-or-later. Derived from Connect4 Game Solver.
 * Copyright (C) 2017-2019 Pascal Pons <contact@gamesolver.org>
 * Modified 2026-12-27 for Connect Four Benchmark: freestanding C, packed
 * full-key cache, null-window threshold search and native / WebAssembly ABI.
 * Provided WITHOUT ANY WARRANTY. See LICENSE and NOTICE.md.
 */
typedef unsigned long long Bits;
typedef unsigned char Byte;
#define BOTTOM 0x40810204081ULL
#define BOARD (BOTTOM * 63)
#define SLOTS 2097169
#define CACHE 4194301
static Byte opening[6 + SLOTS * 3];
static Bits table[CACHE];
Byte *book(void) { return opening; }

static Bits ternary(Bits us, Bits all, int start, int step) {
    Bits key = 0;
    for (int c=start; c>=0 && c<7; c+=step) {
        for (Bits b=1ULL<<(7*c); b & all; b<<=1)
            key=key*3+((b & us)?1:2);
        key*=3;
    }
    return key/3;
}
static int lookup(Bits us, Bits all) {
    Bits a=ternary(us,all,0,1), b=ternary(us,all,6,-1);
    Bits k=a<b?a:b;
    unsigned i=k%SLOTS;
    Byte *p=opening+6+i*2;
    if ((p[0]+256*p[1])!=(k & 65535)) return 0;
    return opening[6+2*SLOTS+i];
}
// Empty cells which would complete a line, whether currently supported or not.
static Bits threats(Bits x, Bits all) {
    Bits w=(x<<1)&(x<<2)&(x<<3);
    for(int d=6;d<=8;d++) {
        Bits a=(x<<d)&(x<<(2*d)), b=(x>>d)&(x>>(2*d));
        w |= (a & ((x>>(d)) | (x<<(3*d)))) | (b & ((x<<d) | (x>>(3*d))));
    }
    return w & BOARD & ~all;
}
// Fail soft. Assumes there is no win in one. Returns a bound on the
// correct side of alpha+0.5, never a depth-limited heuristic evaluation.
static int probe(Bits us, Bits all, int n, int alpha) {
    Bits next=(all+BOTTOM)&BOARD, them=all^us;
    Bits danger=threats(them,all), forced=next&danger;
    if (forced) next=(forced&(forced-1)) ? 0 : forced;
    next &= ~(danger>>1);
    if (!next) return -((42-n)/2);
    if (n>=40) return 0;
    int lo=-((40-n)/2), hi=(41-n)/2;
    if (lo>alpha) return lo;
    if (hi<=alpha) return hi;
    Bits key=us+all;
    Bits *slot=table+key%CACHE, entry=*slot;
    if ((entry>>8)==key && entry) {
        int v=(int)(entry&63)-24;
        if ((entry&64) ? v>alpha : v<=alpha) return v;
    }
    if (n<=16) {
        int exact=lookup(us,all);
        if (exact) return exact-19;
    }
    static const int order[]={3,2,4,1,5,0,6};
    Bits moves[7]; int priority[7], count=0;
    for(int i=0;i<7;i++) {
        Bits move=next&(63ULL<<(order[i]*7));
        if(!move) continue;
        int p=__builtin_popcountll(threats(us|move,all|move)), j=count++;
        while(j && priority[j-1]<p) {
            priority[j]=priority[j-1]; moves[j]=moves[j-1]; j--;
        }
        priority[j]=p; moves[j]=move;
    }
    int best=-22;
    for(int i=0;i<count;i++) {
        int value=-probe(them,all|moves[i],n+1,-alpha-1);
        if(value>best) best=value;
        if(value>alpha) break;
    }
    *slot=(key<<8) | (best>alpha?64:0) | (best+24);
    return best;
}
static int exact(Bits us, Bits all, int n) {
    if(n==42) return 0;
    if((all+BOTTOM)&threats(us,all)) return (43-n)/2;
    int lo=-((42-n)/2), hi=(43-n)/2;
    while(lo<hi) {
        int mid=lo+(hi-lo)/2;
        if(mid<=0 && lo/2<mid) mid=lo/2;
        else if(mid>=0 && hi/2>mid) mid=hi/2;
        int v=probe(us,all,n,mid);
        if(v<=mid) hi=v;
        else lo=v;
    }
    return lo;
}
// Caller supplies a legal nonterminal position. -100 denotes a full column.
int score(Bits us, Bits all, int n, int column) {
    Bits move=(all+BOTTOM)&(63ULL<<(7*column));
    if(!move) return -100;
    if(move&threats(us,all)) return (43-n)/2;
    return -exact(us^all,all|move,n+1);
}
