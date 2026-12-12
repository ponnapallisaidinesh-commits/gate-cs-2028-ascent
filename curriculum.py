from datetime import date,timedelta
from pathlib import Path
START=date(2026,12,12)
BASE='https://gate2027.iitm.ac.in/'
URL={k:BASE+f'static/doc/GATE2027_Syllabus/{k}_GATE2027_Syllabus.pdf' for k in ['CS','GA']}
links=dict(x.split() for x in Path('sources/resources').read_text().splitlines())
links['GA']=BASE+'download'
subjects={}
topics={}
def add(code,name,track,section,requires,units):
    subjects[code]=name
    prev=[list(filter(lambda i:i.startswith(c+'-'),topics))[-1] for c in requires.split()]
    for group in units.split('|'):
        title,parts=group.split(':')
        for part in parts.split(','):
            key=code+'-'+str(1+sum(t['code']==code for t in topics.values()))
            topics[key]=dict(code=code,subject=name,track=track,section=section,topic=title,objective=part,requires=' '.join(prev),level='Foundation' if not prev or '-' + '1' in key else 'Intermediate',minutes=10 if not track else 180,source=URL['CS' if track else 'GA'],course=links[code])
            prev=[key]
add('C','Programming and Data Structures',1,4,'','C fundamentals:Trace expressions and integer division,Branch and loop through a program,Trace function arguments and scope,Follow pointers and memory updates|Arrays:Index arrays and strings,Trace multidimensional arrays|Recursion:Draw call stacks,Solve recursive output traces')
add('DS',subjects['C'],1,4,'C','Linear structures:Simulate stack operations,Trace circular queues,Relink singly and doubly linked lists|Trees:Compute heights and traversals,Insert and delete BST keys,Restore the binary heap property|Graphs:Compare adjacency lists and matrices')
add('DM','Discrete Mathematics',2,1,'','Logic:Build propositional truth tables,Negate first order quantifiers|Structures:Apply set identities,Classify relations,Test injectivity and surjectivity,Draw partial orders,Find joins and meets in lattices,Check monoid and group axioms|Graphs:Find connected components,Construct matchings,Bound chromatic number|Combinatorics:Count with inclusion and exclusion,Solve recurrence relations,Extract generating function coefficients')
add('LA','Linear Algebra',2,1,'','Matrices:Multiply and find rank,Evaluate determinants,Classify linear systems,Compute eigenvalues and eigenvectors,Factor with LU')
add('CA','Calculus',2,1,'','Analysis:Evaluate limits,Test continuity and differentiability,Locate maxima and minima,Apply the mean value theorem,Evaluate definite integrals')
add('PS','Probability and Statistics',2,1,'CA','Statistics:Compute mean median mode and standard deviation|Probability:Compute conditional probabilities,Apply Bayes theorem,Derive random variable expectations|Distributions:Distinguish uniform and normal laws,Use exponential waiting times,Compute Poisson counts,Compute binomial probabilities')
add('DL','Digital Logic',2,2,'','Boolean algebra:Simplify with identities,Group Karnaugh maps,Minimize by tabular method|Circuits:Design combinational circuits,Trace sequential circuits|Numbers:Represent signed fixed point values,Detect arithmetic overflow,Normalize floating point results')
add('CO','Computer Organization and Architecture',2,3,'DL','Processor:Decode instructions and addressing modes,Design an ALU,Compare hardwired and microprogrammed control|Memory:Decode memory interfaces,Compute hierarchy access time,Map cache blocks|I/O:Compare interrupts and DMA|Pipelining:Compute throughput,Resolve pipeline hazards')
add('AL','Algorithms',1,5,'DS DM','Analysis:Bound worst case time and space,Analyze binary search,Trace comparison sorts,Compare linear time sorts,Resolve hash collisions|Design:Derive divide and conquer recurrences,Justify greedy choices,Build dynamic programming tables|Graphs:Trace BFS and DFS,Construct minimum spanning trees,Compute shortest paths')
add('OS','Operating Systems',3,8,'C CO','Execution:Identify system calls,Trace process creation,Compare processes and threads,Choose IPC mechanisms|Concurrency:Identify races,Synchronize with semaphores,Detect and avoid deadlock|Scheduling:Compute CPU waiting time,Compare I/O schedules|Storage:Translate memory addresses,Count virtual memory page faults,Trace file allocation')
add('CN','Computer Networks',3,10,'OS','Architecture:Explain layering,Compare circuit packet and virtual circuit switching,Compute delay and throughput|Data link:Detect errors with CRC,Analyze medium access control,Trace Ethernet forwarding|Routing:Update distance vectors,Run link state routing|IPv4:Calculate fragmentation offsets,Allocate CIDR blocks,Trace NAT mappings|Transport:Trace TCP flow control,Compute congestion window changes,Order socket API calls|Applications:Resolve DNS queries,Analyze HTTP exchanges')
add('TC','Theory of Computation',4,6,'DM','Regular languages:Construct regular expressions,Convert NFA to DFA,Minimize finite automata,Apply regular pumping lemma|Context free languages:Derive strings with CFGs,Design pushdown automata,Apply context free pumping lemma|Computability:Trace Turing machines,Prove undecidability by reduction')
add('CD','Compiler Design',4,7,'TC','Front end:Tokenize source code,Compute FIRST and FOLLOW,Build predictive parsing tables,Trace shift reduce parsing,Apply syntax directed translation|Execution:Draw runtime environments,Generate intermediate code|Optimization:Perform local optimization,Propagate constants,Solve liveness equations,Eliminate common subexpressions')
add('DB','Databases',4,9,'C','Modeling:Convert ER models to relations,Identify keys and integrity constraints|Queries:Evaluate relational algebra,Express tuple calculus queries,Trace SQL joins,Aggregate with SQL|Design:Compute dependency closures,Decompose into normal forms|Storage:Compare file organizations,Trace B and B+ tree indexing|Transactions:Test serializability,Analyze locking and concurrency control')
add('GA','General Aptitude',0,'1–4','','Verbal:Correct tenses articles and agreement,Choose adjectives prepositions conjunctions and other parts of speech,Infer words idioms and phrases in context,Read and sequence narratives|Quantitative:Interpret bar pie charts tables and maps,Read 2D and 3D plots,Estimate ratios and percentages,Simplify powers exponents and logarithms,Count permutations and combinations,Sum series,Apply geometry and mensuration,Compute statistics and probability|Analytical:Use deduction and induction,Find analogies and numerical relations|Spatial:Translate rotate scale and mirror shapes,Assemble and group shapes,Infer paper folds cuts and patterns in 2D and 3D')
def order():
    left=[i for i,t in topics.items() if t['track']]
    while left:
        for c in 'C DM DL LA DS CO CA AL OS TC DB PS CD CN'.split():
            i=next((i for i in left if topics[i]['code']==c),None)
            if i and not set(topics[i]['requires'].split())&set(left):
                left.remove(i)
                yield i
core=list(order())
ga=[i for i in topics if i not in core]

import json
for objective,(url,title,medium) in json.loads(Path('sources/library.json').read_text()).items():
    topics[objective].update(resource=url,reference=title,medium=medium,checked='2026-12-12')
lessons={}
for line in Path('sources/lessons').read_text().splitlines():
    if line in subjects:
        section=line
        number=0
    else:
        number+=1
        lessons[f'{section}-{number}']=line.split('|')
if set(lessons)!=set(topics):
    raise ValueError(set(lessons)^set(topics))
for k,(concept,example) in lessons.items():
    topics[k].update(concept=concept,example=example)
