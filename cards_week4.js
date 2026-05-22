[
  // ─── 1. yield from vs env.process() vs fire-and-forget ───────────────
  { type: "concept", title: "Three Ways to Call a Sub-Process", body: "In SimPy, when one process needs to run another, you have three choices: <b>yield from gen()</b> (sequential, pure Python), <b>yield env.process(gen())</b> (sequential, SimPy-managed), and <b>env.process(gen())</b> without yield (fire-and-forget, concurrent). Think of it like cooking: yield from = \"wait for the oven,\" fire-and-forget = \"put it in the oven and keep chopping.\"" },

  { type: "example", title: "yield from vs env.process()", body: "<pre>def sub(env):\n    yield env.timeout(2)\n\ndef main(env):\n    yield from sub(env)        # waits 2 min\n    yield env.process(sub(env)) # also waits 2 min\n    env.process(sub(env))       # fires and moves on</pre>" },

  { type: "quiz", title: "Pick the Concurrent Call", body: "Which pattern lets the caller continue immediately while the sub-process runs in the background?", options: ["yield from sub(env)", "yield env.process(sub(env))", "env.process(sub(env))", "sub(env)"], answer: 2, explanation: "env.process(sub(env)) without yield spawns the sub-process concurrently. The caller does not wait. Both yield from and yield env.process() block the caller. Option D is a silent bug -- it creates a generator object that never runs." },

  // ─── 2. The silent bug ───────────────────────────────────────────────
  { type: "insight", title: "The Silent Bug: Bare Generator Call", body: "You might think calling <code>coat(env, name)</code> runs the function. Actually, it creates a generator object that sits idle and is immediately garbage-collected. No error, no warning -- just silent nothing. This is the #1 SimPy beginner bug." },

  // ─── 3. Return values from sub-generators ────────────────────────────
  { type: "concept", title: "Capturing Return Values", body: "<code>yield from</code> captures return values directly, just like a normal function call. With <code>env.process()</code>, you must save the Process object and read <code>proc.value</code> after yielding it. Think of yield from as a direct phone call, and env.process + .value as sending a letter and reading the reply." },

  { type: "example", title: "Return Values: Two Patterns", body: "<pre># Pattern 1: yield from\npassed = yield from inspect(env, qc, rng)\n\n# Pattern 2: env.process + .value\nproc = env.process(inspect(env, qc, rng))\nyield proc\npassed = proc.value</pre>" },

  { type: "quiz", title: "Getting Return Values", body: "You used <code>proc = env.process(sub(env))</code> and <code>yield proc</code>. How do you get the sub-process's return value?", options: ["proc.result", "proc.value", "proc.return_value", "yield proc returns it directly"], answer: 1, explanation: "After yielding a Process event, its return value is stored in proc.value. This is a SimPy convention." },

  // ─── 4. timeout(0) ──────────────────────────────────────────────────
  { type: "concept", title: "timeout(0): Defer, Don't Skip", body: "<code>yield env.timeout(0)</code> does NOT skip time. It re-queues the current process at the back of the event list for the <em>same</em> simulation time. Like raising your hand in a meeting: \"I'll let everyone else speak first, then continue.\" Same clock tick, different execution order." },

  { type: "example", title: "timeout(0) Fixes Event Ordering", body: "At t=3, both demand and order fire. Demand runs first, stock goes negative.<pre>def demand(env, inv, use_t0):\n    yield env.timeout(1)\n    if use_t0:\n        yield env.timeout(0)  # defer: let order land first\n    inv['level'] -= 10</pre>\nWith timeout(0), the order process runs first at t=3, restocking before demand fires." },

  { type: "insight", title: "timeout(0) Can Mask Bugs", body: "You might think timeout(0) is a great fix for ordering issues. Actually, it can hide a deeper bug. If a monitor sees a server as busy at t=0, the real fix is to register the monitor process BEFORE the customer process -- not to slap timeout(0) on the customer." },

  { type: "quiz", title: "What Does timeout(0) Do?", body: "What happens when a process executes <code>yield env.timeout(0)</code>?", options: ["It skips to the next simulation time", "Nothing happens at all", "It re-queues behind other events at the same time", "It resets the simulation clock"], answer: 2, explanation: "timeout(0) defers execution. The process is placed at the back of the event queue for the current simulation time, allowing other already-scheduled events at the same time to run first." },

  // ─── 5. Clean code principles ────────────────────────────────────────
  { type: "concept", title: "Clean Code: One Function per Actor", body: "Give every physical actor (machine, inspector, customer) its own generator function. The entity's lifecycle calls sub-functions with <code>yield from</code>. Record statistics right when events happen -- compute wait = env.now - t_arrive right after <code>yield req</code>, not in a separate monitor." },

  // ─── 6. Series/tandem queues ─────────────────────────────────────────
  { type: "concept", title: "Tandem (Series) Queues", body: "In a tandem queue network, entities pass through multiple stages in sequence -- like an assembly line. Each stage has its own server and queue. A customer finishes Stage 1, then immediately enters Stage 2's queue. The total flow time is the sum of all waits and service times." },

  { type: "example", title: "2-Stage Bank Network", body: "All customers use the ATM (Stage 1, Exp(2) min), then 40% go to the Teller (Stage 2, Exp(4) min).<pre>def customer(env, atm, teller, rng, stats):\n    arrival = env.now\n    w1, s1 = yield from use_atm(env, atm, rng)\n    if rng.random() < 0.40:\n        w2, s2 = yield from use_teller(env, teller, rng)\n    stats['flow_time'].append(env.now - arrival)</pre>" },

  { type: "quiz", title: "Tandem Queue Flow Time", body: "In a 2-stage tandem queue, Stage 1 has mean wait 4 min and service 2 min. Stage 2 has mean wait 3 min and service 4 min. All entities visit both stages. What is the mean flow time?", options: ["6 min", "9 min", "13 min", "7 min"], answer: 2, explanation: "Flow time = wait1 + service1 + wait2 + service2 = 4 + 2 + 3 + 4 = 13 min. In tandem queues, flow time is the sum across all stages visited." },

  // ─── 7. Cycle time, flow time, takt time ─────────────────────────────
  { type: "concept", title: "Flow Time vs. Cycle Time vs. Takt Time", body: "<b>Flow time</b> (sojourn time): total time an entity spends in the system, from arrival to departure. <b>Cycle time</b>: time between successive completions (inverse of throughput). <b>Takt time</b>: available time divided by demand -- the pace you need to meet demand." },

  { type: "quiz", title: "Which Metric?", body: "A factory completes one unit every 5 minutes. Customer demand requires one unit every 6 minutes. What is the cycle time and what is the takt time?", options: ["Cycle=5, Takt=6", "Cycle=6, Takt=5", "Both are 5", "Both are 6"], answer: 0, explanation: "Cycle time = 5 min (time between completions). Takt time = 6 min (pace required by demand). Since cycle < takt, the factory is meeting demand." },

  // ─── 8. The bottleneck rule ──────────────────────────────────────────
  { type: "concept", title: "The Bottleneck Rule", body: "In a tandem system, the maximum throughput equals the capacity of the slowest stage. Like a highway: traffic can only flow as fast as the narrowest lane allows. Adding capacity anywhere else won't help until the bottleneck is relieved." },

  { type: "insight", title: "Bottleneck Shifts", body: "You might think fixing the bottleneck solves everything. Actually, once you speed up the slowest stage, a different stage becomes the new bottleneck. In the fulfillment center notebook, adding more pickers shifted the bottleneck to packing -- latency stopped improving beyond 3 pickers." },

  { type: "quiz", title: "Identify the Bottleneck", body: "A 3-stage line: Stage 1 serves at 10/hr, Stage 2 at 6/hr, Stage 3 at 8/hr. What is the system throughput?", options: ["10/hr", "8/hr", "6/hr", "24/hr"], answer: 2, explanation: "Throughput = min(10, 6, 8) = 6/hr. Stage 2 is the bottleneck. No matter how fast Stages 1 and 3 are, the system cannot exceed 6/hr." },

  // ─── 9. Probabilistic routing and merging ────────────────────────────
  { type: "concept", title: "Probabilistic Routing (Split)", body: "After a stage, entities may go to different destinations based on probability: <code>if rng.random() < 0.40: yield from use_teller(...)</code>. The effective arrival rate at Stage 2 is p times the original rate. Example: lambda=1/3, p=0.40 gives lambda_eff = 0.133/min at the teller, so rho = 0.133 x 4 = 0.53." },

  // ─── 10. Feedback/rework loops ───────────────────────────────────────
  { type: "concept", title: "Rework Loops: while not passed", body: "Some entities fail inspection and must repeat an earlier stage. This creates a feedback loop. In SimPy, model it as a <code>while not passed</code> loop: coat, inspect, and if failed, go back to coating. Cap retries at k to prevent infinite loops -- after k failures, scrap the item." },

  { type: "quiz", title: "Rework Loop Behavior", body: "A batch has p_fail=0.20 and max rework k=3. What is the maximum number of times it can go through coating?", options: ["3 times", "4 times", "1 time", "Infinite"], answer: 1, explanation: "The batch gets 1 initial attempt + up to 3 rework attempts = 4 total coating visits. After 3 rework failures (4 total visits), it is scrapped." },

  // ─── 11. Effective arrival rate with feedback ────────────────────────
  { type: "concept", title: "Effective Arrival Rate: lambda_eff = lambda / (1-p)", body: "Rework loops create hidden load. If external arrivals are lambda and each item has probability p of looping back, the effective rate at the machine is lambda / (1-p). With lambda=0.2/min and p=0.20: lambda_eff = 0.2/0.8 = 0.25/min. That is 25% more traffic than the naive calculation!" },

  { type: "insight", title: "Rework Can Saturate a \"Safe\" System", body: "You might think utilization = lambda x service_mean = 0.2 x 4 = 0.80 is fine. Actually, with 20% rework, lambda_eff = 0.25 and true utilization = 0.25 x 4 = 1.00 -- right at saturation! The tablet model in Lecture 7 confirms this: mean flow time explodes." },

  { type: "quiz", title: "Effective Arrival Rate", body: "External arrivals at lambda=0.5/min. Each item has 30% probability of rework. What is the effective arrival rate at the machine?", options: ["0.50/min", "0.65/min", "0.71/min", "1.50/min"], answer: 2, explanation: "lambda_eff = lambda / (1 - p) = 0.5 / (1 - 0.3) = 0.5 / 0.7 = 0.714/min. The rework loop amplifies the arrival rate by 43%." },

  // ─── 12. Priority starvation ─────────────────────────────────────────
  { type: "concept", title: "Priority Redistributes Wait, Doesn't Reduce It", body: "Giving rework batches higher priority than new batches does not reduce total waiting -- it moves waiting from rework batches to new batches. Like a hospital ER: letting critical patients jump the queue helps them, but everyone else waits longer. Total wait in the system stays the same." },

  { type: "quiz", title: "Priority and Total Wait", body: "A system uses priority queuing: rework batches get priority 1, new batches get priority 2. What happens to the system's total average wait compared to FCFS?", options: ["It decreases", "It increases", "It stays the same", "It depends on arrival rate"], answer: 2, explanation: "Priority does not change total work or total waiting. It only redistributes who waits more and who waits less. Conservation of work: the total average wait is unchanged." },

  // ─── 13. simpy.Store ─────────────────────────────────────────────────
  { type: "concept", title: "simpy.Store: A Queue of Objects", body: "A Store holds distinct Python objects. <code>put(item)</code> adds an object, <code>get()</code> retrieves the oldest one (FIFO). If the store is empty, get blocks. If at capacity, put blocks. Think of it as a conveyor belt: items go in one end and come out the other in order." },

  { type: "example", title: "Store: Producer-Consumer", body: "<pre>store = simpy.Store(env, capacity=5)\n\ndef producer(env, store):\n    yield store.put('widget_A')\n\ndef consumer(env, store):\n    item = yield store.get()  # blocks if empty\n    print(item)  # 'widget_A'</pre>" },

  { type: "insight", title: "Never Use store.items.append()", body: "You might think <code>store.items.append(x)</code> is a shortcut for <code>store.put(x)</code>. Actually, direct append bypasses SimPy's event system: it ignores capacity limits, and waiting get() calls are never woken up. Always use <code>yield store.put()</code>." },

  // ─── 14. simpy.FilterStore ───────────────────────────────────────────
  { type: "concept", title: "simpy.FilterStore: Get with a Predicate", body: "FilterStore extends Store with selective retrieval. <code>get(filter=lambda x: x.category == 'food')</code> returns the first item matching the predicate. Critical difference from Store: FilterStore is NOT strictly FIFO. A later get request can fire before an earlier one if its filter matches an available item first." },

  { type: "example", title: "FilterStore: Tool Crib", body: "<pre>crib = simpy.FilterStore(env, capacity=10)\ncrib.items.append(Tool('drill', 1))\ncrib.items.append(Tool('wrench', 2))\n\ndef operator(env, crib):\n    tool = yield crib.get(\n        filter=lambda t: t.type == 'wrench')\n    yield env.timeout(5)  # use tool\n    yield crib.put(tool)  # return it</pre>" },

  { type: "quiz", title: "FilterStore Ordering", body: "Process A requests a large tool (size >= 10). Process B, registered later, requests a small tool (size < 5). A small tool arrives. Who gets served?", options: ["Process A (registered first)", "Process B (filter matches)", "Neither -- deadlock", "Random choice"], answer: 1, explanation: "FilterStore is NOT FIFO for different filters. When the small tool arrives, it matches B's filter but not A's. B gets served first even though A has been waiting longer." },

  // ─── 15. simpy.PriorityStore ─────────────────────────────────────────
  { type: "concept", title: "simpy.PriorityStore: Lowest Number Wins", body: "PriorityStore retrieves items by priority, not arrival order. Items must be wrapped: <code>simpy.PriorityItem(priority, item)</code>. Lowest priority number comes out first. Key distinction: PriorityResource prioritizes <em>requesters</em>; PriorityStore prioritizes <em>items</em>." },

  { type: "example", title: "PriorityStore: Task Dispatch", body: "<pre>pstore = simpy.PriorityStore(env)\npstore.put(simpy.PriorityItem(2, 'routine'))\npstore.put(simpy.PriorityItem(0, 'URGENT'))\npstore.put(simpy.PriorityItem(1, 'important'))\n\ntask = yield pstore.get()  # PriorityItem(0, 'URGENT')\nprint(task.item)           # 'URGENT'\nprint(task.priority)       # 0</pre>" },

  { type: "quiz", title: "PriorityStore vs PriorityResource", body: "What is the key difference between PriorityStore and PriorityResource?", options: ["PriorityStore is faster", "PriorityResource prioritizes requesters; PriorityStore prioritizes items", "They are the same thing", "PriorityStore uses FIFO"], answer: 1, explanation: "PriorityResource decides which waiting process gets the resource next (requester priority). PriorityStore decides which stored item gets retrieved next (item priority). Completely different use cases." },

  // ─── 16. simpy.Container ─────────────────────────────────────────────
  { type: "concept", title: "simpy.Container: Bulk Fungible Resources", body: "A Container holds a continuous level of identical units -- think gasoline, packing supplies, or water. <code>put(amount)</code> adds units, <code>get(amount)</code> removes them. Operations are all-or-nothing: <code>get(100)</code> blocks until 100 units are available, no partial withdrawal. Check the current level with <code>.level</code>." },

  { type: "example", title: "Container: Gas Station", body: "<pre>tank = simpy.Container(env, capacity=200, init=200)\n\ndef car(env, tank):\n    fuel_needed = rng.uniform(20, 40)\n    yield tank.get(fuel_needed)  # blocks if not enough\n\ndef tanker(env, tank):\n    if tank.level < 50:  # threshold\n        refill = tank.capacity - tank.level\n        yield tank.put(refill)</pre>" },

  { type: "quiz", title: "Container Behavior", body: "A Container has capacity=100 and current level=30. A process calls <code>yield tank.get(50)</code>. What happens?", options: ["Gets 30 units (partial fill)", "Blocks until level reaches 50", "Raises an error", "Gets 50 and level goes to -20"], answer: 1, explanation: "Container operations are all-or-nothing. Since only 30 units are available and 50 are requested, the process blocks until enough units are added via put() to reach at least 50." },

  // ─── 17. Decision tree: Resource vs Store vs Container ───────────────
  { type: "concept", title: "When to Use Which Resource Type", body: "Use <b>Resource</b> when entities borrow a server and return it (barber chairs, machines). Use <b>Store</b> when distinct objects flow through and are consumed (orders, messages, tools with identity). Use <b>Container</b> when tracking a fungible level (fuel, inventory count, packing supplies)." },

  { type: "quiz", title: "Resource Selection", body: "You are modeling a warehouse where orders (each with a unique SKU list) queue up for pickers, and packing tape is consumed from a shared roll. Which resource types do you need?", options: ["Resource for orders, Resource for tape", "Store for orders, Container for tape", "Container for both", "Store for both"], answer: 1, explanation: "Orders are distinct objects with attributes (SKU list) -> Store (or PriorityStore for express priority). Packing tape is a fungible consumable measured by amount -> Container." },

  // ─── 18. env.event() ─────────────────────────────────────────────────
  { type: "concept", title: "env.event(): Manual Broadcast Signal", body: "Create a custom event with <code>signal = env.event()</code>. Any process can <code>yield signal</code> to wait for it. When someone calls <code>signal.succeed()</code>, ALL waiting processes wake up simultaneously. Events are single-use: once triggered, create a new one for the next round." },

  { type: "example", title: "Shift-End Broadcast", body: "<pre>shift_end = env.event()\n\ndef manager(env, shift_end):\n    yield env.timeout(480)\n    shift_end.succeed()  # wake ALL workers\n\ndef worker(env, shift_end):\n    while True:\n        result = yield shift_end | env.timeout(10)\n        if shift_end in result:\n            return  # clock out</pre>" },

  { type: "quiz", title: "Custom Events", body: "Three processes are waiting on the same <code>env.event()</code>. When <code>.succeed()</code> is called, how many processes wake up?", options: ["Only the first one", "One random one", "All three", "None -- events are single-use"], answer: 2, explanation: "env.event() is a broadcast mechanism. When succeed() is called, ALL processes yielding on that event wake up at the same simulation time. The event is single-use for triggering, but multi-listener." },

  // ─── 19. process.interrupt() ─────────────────────────────────────────
  { type: "concept", title: "process.interrupt(): Machine Breakdowns", body: "To model breakdowns, a separate process calls <code>machine_proc.interrupt('failure')</code>. Inside the machine process, the current <code>yield env.timeout(service)</code> raises <code>simpy.Interrupt</code>. Catch it with try/except to handle repair. The interrupt cause is available as <code>ir.cause</code>." },

  // ─── 20. Guard-before-interrupt pattern ──────────────────────────────
  { type: "concept", title: "Guard Before Interrupting", body: "If a breakdown fires while the machine is already down, the interrupt hits the repair timeout -- crashing the process. Solution: set a <code>machine_down</code> flag and check it before interrupting. The breakdown process only calls <code>interrupt()</code> when <code>not machine_down</code>." },

  { type: "quiz", title: "Why Guard Before Interrupt?", body: "What happens if you interrupt a process that is currently in its repair timeout (not wrapped in try/except)?", options: ["Nothing -- interrupts are queued", "The repair finishes normally", "The process crashes with an uncaught Interrupt", "SimPy ignores the second interrupt"], answer: 2, explanation: "Every yield point is interruptible. If the repair timeout is not inside a try/except, a second interrupt during repair raises an uncaught simpy.Interrupt that kills the process. The guard pattern prevents this." },

  // ─── 21. Remaining service time after breakdown ──────────────────────
  { type: "concept", title: "Remaining Service After Breakdown", body: "When a breakdown interrupts service, you need to resume where you left off. Record <code>start = env.now</code> before service. In the except block: <code>elapsed = env.now - start</code>, <code>remaining = service_time - elapsed</code>. After repair, <code>yield env.timeout(remaining)</code>." },

  { type: "example", title: "Remaining Time Calculation", body: "Job starts at t=20, service_time=10. Breakdown at t=24.<pre>start = env.now  # 20\ntry:\n    yield env.timeout(service_time)\nexcept simpy.Interrupt:\n    elapsed = env.now - start    # 24-20=4\n    remaining = service_time - elapsed  # 6\n    yield env.timeout(repair_time)  # fix\n    yield env.timeout(remaining)  # finish</pre>" },

  { type: "quiz", title: "Remaining Service Time", body: "A job with service_time=10 starts at t=20. Breakdown hits at t=24. Repair takes 6 min. When does the job finish?", options: ["t=30", "t=36", "t=40", "t=34"], answer: 1, explanation: "Elapsed = 24 - 20 = 4 min of service done. Remaining = 10 - 4 = 6 min. Repair finishes at t = 24 + 6 = 30. Remaining service finishes at t = 30 + 6 = 36." },

  // ─── 22. RealtimeEnvironment ─────────────────────────────────────────
  { type: "concept", title: "RealtimeEnvironment: Demos Only", body: "<code>RealtimeEnvironment(factor=0.1)</code> couples the sim clock to wall time: 1 sim-unit = 0.1 real seconds. With <code>strict=False</code>, it catches up silently if computation is slow. Same events, same results -- only wall-clock pace differs. Use for live dashboards and demos, NEVER for experiments (it's thousands of times slower)." },

  { type: "quiz", title: "RealtimeEnvironment Usage", body: "When should you use RealtimeEnvironment?", options: ["Always, for more accurate results", "For statistical experiments with many replications", "Only for live demos and hardware-in-the-loop", "When you need faster execution"], answer: 2, explanation: "RealtimeEnvironment couples sim time to wall time, making it orders of magnitude slower than regular Environment. Use it only for live demos, dashboards, or hardware-in-the-loop. For experiments, always use the regular Environment." },

  // ─── 23. Little's Law as validation ──────────────────────────────────
  { type: "concept", title: "Little's Law: L = lambda * W", body: "Little's Law states that the long-run average number in system (L) equals the arrival rate (lambda) times the average time in system (W). It holds for ANY stable queueing system, regardless of distribution. Use it to validate your simulation: compute L from time-weighted occupancy, W from flow times, lambda from counting arrivals." },

  { type: "quiz", title: "Little's Law Check", body: "Your simulation shows L=5.0, lambda=2.0/min, and W=3.0 min. Is the simulation consistent?", options: ["Yes, because 5.0 = 2.0 x 3.0 is close enough", "No, because L should be 6.0", "Cannot tell without more data", "Yes, because L < lambda x W is always fine"], answer: 1, explanation: "Little's Law: L = lambda x W = 2.0 x 3.0 = 6.0. Your simulation shows L = 5.0, which is a 17% deviation. This suggests a bug, insufficient warm-up, or too short a horizon." },

  // ─── 24. Top pitfalls checklist ──────────────────────────────────────
  { type: "concept", title: "Top 7 Pitfalls Checklist", body: "<b>1.</b> Bare generator call -- <code>sub(env)</code> never runs without yield from / env.process. <b>2.</b> Forgetting to release resources -- use <code>with</code> context manager. <b>3.</b> Ignoring rework in utilization -- use lambda_eff = lambda/(1-p). <b>4.</b> Using store.items.append() instead of yield store.put()." },

  { type: "concept", title: "Top 7 Pitfalls (continued)", body: "<b>5.</b> Not validating with Little's Law -- check L = lambda x W at every stage. <b>6.</b> Interrupting an already-down machine -- use the guard-before-interrupt pattern. <b>7.</b> Using RealtimeEnvironment for experiments -- same results, thousands of times slower. Always use regular Environment for statistics." },

  { type: "quiz", title: "Spot the Bug", body: "What is wrong with this code?<br><code>def customer(env, server):<br>&nbsp;&nbsp;req = server.request()<br>&nbsp;&nbsp;yield req<br>&nbsp;&nbsp;yield env.timeout(5)<br>&nbsp;&nbsp;# done!</code>", options: ["Missing yield from", "Server is never released", "timeout should be timeout(0)", "Nothing is wrong"], answer: 1, explanation: "The resource is requested but never released. After the customer finishes, the server stays locked forever. Fix: use 'with server.request() as req' or explicitly call server.release(req)." },

  // ─── Synthesis cards ─────────────────────────────────────────────────
  { type: "insight", title: "The Fulfillment Center Uses ALL Resource Types", body: "The Lecture 8 warehouse model combines every resource type in one system: PriorityStore for the order queue (express before standard), FilterStore for inventory shelves (pick by category), Container for packing supplies (fungible), and process.interrupt() for conveyor breakdowns. Real systems mix resource types." },

  { type: "quiz", title: "Warehouse Resource Mapping", body: "In the fulfillment center model, which resource type holds the packing supplies?", options: ["simpy.Resource", "simpy.Store", "simpy.Container", "simpy.FilterStore"], answer: 2, explanation: "Packing supplies are fungible (one unit is the same as another) and tracked by level. This is exactly the Container use case: put(amount)/get(amount) with a capacity and current level." },

  { type: "quiz", title: "Final Synthesis", body: "A tablet coating system has lambda=0.2/min, p_fail=0.25, k=3, service mean=4 min. What is the effective utilization of the coating machine?", options: ["0.80", "1.07", "0.60", "1.00"], answer: 1, explanation: "lambda_eff = 0.2 / (1 - 0.25) = 0.2 / 0.75 = 0.267/min. Utilization = 0.267 x 4 = 1.067. The system is over-saturated -- queues will grow without bound (with infinite k). The k=3 cap prevents this by scrapping items." },
]