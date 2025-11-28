import React, { useState, useEffect } from "react";
import { Play, Pause, RotateCcw, ChevronRight } from "lucide-react";

const NodeJsConcurrencyViz = () => {
  const [step, setStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1500);
  const [mode, setMode] = useState("with-lock"); // 'with-lock' or 'without-lock'

  const stepsWithLock = [
    {
      time: 0,
      description: "Initial State - Server is idle, waiting for requests",
      callStack: [],
      eventLoop: [],
      webApis: [],
      callbackQueue: [],
      database: [],
      explanation: "The Node.js server is running. Event loop is spinning, checking for work.",
    },
    {
      time: 1,
      description: "Two HTTP requests arrive simultaneously",
      callStack: [],
      eventLoop: ["Request 1: POST /deposit", "Request 2: POST /deposit"],
      webApis: [],
      callbackQueue: [],
      database: [],
      explanation: "Both requests enter the event loop queue. They're waiting to be processed.",
    },
    {
      time: 2,
      description: "Event loop picks Request 1",
      callStack: ["deposit(walletId:1, amount:10)"],
      eventLoop: ["Request 2: POST /deposit"],
      webApis: [],
      callbackQueue: [],
      database: [],
      explanation:
        "Request 1's controller method is pushed to the call stack and starts executing.",
    },
    {
      time: 3,
      description: "Request 1 validates input",
      callStack: ["deposit()", "└─ if (amount <= 0)"],
      eventLoop: ["Request 2: POST /deposit"],
      webApis: [],
      callbackQueue: [],
      database: [],
      explanation: "Synchronous validation happens immediately in the call stack.",
    },
    {
      time: 4,
      description: "Request 1 starts transaction",
      callStack: ["deposit()", "└─ em.transactional()"],
      eventLoop: ["Request 2: POST /deposit"],
      webApis: [],
      callbackQueue: [],
      database: [],
      explanation: "Transaction wrapper begins. Still synchronous JavaScript code.",
    },
    {
      time: 5,
      description: "Request 1 issues database query (SELECT FOR UPDATE)",
      callStack: [],
      eventLoop: ["Request 2: POST /deposit"],
      webApis: ["Request 1: await em.findOne() - DB Query"],
      callbackQueue: [],
      database: ["Req 1: SELECT * FROM wallets WHERE id=1 FOR UPDATE"],
      explanation:
        "CRITICAL: The await causes Request 1 to pause. Query is sent to DB. Call stack is now EMPTY!",
    },
    {
      time: 6,
      description: "Event loop picks Request 2 (Call stack was empty!)",
      callStack: ["deposit(walletId:1, amount:10)"],
      eventLoop: [],
      webApis: ["Request 1: await em.findOne() - DB Query"],
      callbackQueue: [],
      database: ["Req 1: SELECT * FROM wallets WHERE id=1 FOR UPDATE"],
      explanation:
        "Because Request 1 is waiting, Request 2 now executes! This is key to concurrency.",
    },
    {
      time: 7,
      description: "Request 2 validates input",
      callStack: ["deposit()", "└─ if (amount <= 0)"],
      eventLoop: [],
      webApis: ["Request 1: await em.findOne() - DB Query"],
      callbackQueue: [],
      database: ["Req 1: SELECT * FROM wallets WHERE id=1 FOR UPDATE"],
      explanation:
        "Request 2 does its validation while Request 1 is still waiting for the database.",
    },
    {
      time: 8,
      description: "Request 2 also issues database query",
      callStack: [],
      eventLoop: [],
      webApis: [
        "Request 1: await em.findOne() - DB Query",
        "Request 2: await em.findOne() - DB Query",
      ],
      callbackQueue: [],
      database: [
        "Req 1: SELECT * FROM wallets WHERE id=1 FOR UPDATE",
        "Req 2: SELECT * FROM wallets WHERE id=1 FOR UPDATE (BLOCKED!)",
      ],
      explanation:
        "Request 2 also awaits! Now BOTH are waiting. Call stack is empty again. Database has 2 queries.",
    },
    {
      time: 9,
      description: "Database processes Request 1's query",
      callStack: [],
      eventLoop: [],
      webApis: [
        "Request 1: await em.findOne() - DB Query",
        "Request 2: await em.findOne() - DB Query",
      ],
      callbackQueue: [],
      database: ["Req 1: Locked wallet row (balance: 100)", "Req 2: WAITING for lock..."],
      explanation:
        "PostgreSQL locks the row for Request 1. Request 2's query must WAIT at the database level.",
    },
    {
      time: 10,
      description: "Request 1 gets database response",
      callStack: [],
      eventLoop: [],
      webApis: ["Request 2: await em.findOne() - DB Query"],
      callbackQueue: ["Request 1: Resume with wallet data"],
      database: ["Req 1: Locked wallet row (balance: 100)", "Req 2: WAITING for lock..."],
      explanation: "Database returns wallet data to Request 1. The callback goes to the queue.",
    },
    {
      time: 11,
      description: "Event loop picks Request 1's callback",
      callStack: ["deposit()", "└─ const wallet = {balance: 100}"],
      eventLoop: [],
      webApis: ["Request 2: await em.findOne() - DB Query"],
      callbackQueue: [],
      database: ["Req 1: Locked wallet row", "Req 2: WAITING for lock..."],
      explanation:
        "Request 1 resumes execution with the wallet data. It still holds the database lock!",
    },
    {
      time: 12,
      description: "Request 1 calculates new balance",
      callStack: ["deposit()", "└─ newBalance = 100 + 10 = 110"],
      eventLoop: [],
      webApis: ["Request 2: await em.findOne() - DB Query"],
      callbackQueue: [],
      database: ["Req 1: Locked wallet row", "Req 2: WAITING for lock..."],
      explanation: "Synchronous calculation happens. Request 2 is STILL waiting at the database.",
    },
    {
      time: 13,
      description: "Request 1 simulates processing delay",
      callStack: [],
      eventLoop: [],
      webApis: [
        "Request 1: await simulateProcessing() - setTimeout",
        "Request 2: await em.findOne() - DB Query",
      ],
      callbackQueue: [],
      database: ["Req 1: Locked wallet row", "Req 2: WAITING for lock..."],
      explanation:
        "Request 1 awaits again (setTimeout). Call stack empties. Both requests are waiting now.",
    },
    {
      time: 14,
      description: "Request 1 processing completes",
      callStack: [],
      eventLoop: [],
      webApis: ["Request 2: await em.findOne() - DB Query"],
      callbackQueue: ["Request 1: Resume after delay"],
      database: ["Req 1: Locked wallet row", "Req 2: WAITING for lock..."],
      explanation: "setTimeout fires, Request 1's callback goes to queue.",
    },
    {
      time: 15,
      description: "Request 1 updates balance in DB",
      callStack: ["deposit()", "└─ wallet.balance = 110", "└─ em.flush()"],
      eventLoop: [],
      webApis: ["Request 2: await em.findOne() - DB Query"],
      callbackQueue: [],
      database: ["Req 1: UPDATE wallets SET balance=110 WHERE id=1", "Req 2: WAITING for lock..."],
      explanation: "Request 1 updates the wallet and flushes changes to database.",
    },
    {
      time: 16,
      description: "Request 1 transaction commits and releases lock",
      callStack: ["deposit()", "└─ return {walletId: 1, balance: 110}"],
      eventLoop: [],
      webApis: ["Request 2: await em.findOne() - DB Query"],
      callbackQueue: [],
      database: ["Req 1: COMMIT (lock released!)", "Req 2: Lock acquired! Reading balance=110"],
      explanation:
        "CRITICAL: Lock is released. Request 2 can now proceed with the UPDATED balance.",
    },
    {
      time: 17,
      description: "Request 1 completes, Request 2 gets data",
      callStack: [],
      eventLoop: [],
      webApis: [],
      callbackQueue: ["Request 2: Resume with wallet data"],
      database: ["Req 2: Locked wallet row (balance: 110)"],
      explanation:
        "Request 1 is done. Request 2 finally gets the wallet with the correct balance of 110.",
    },
    {
      time: 18,
      description: "Request 2 calculates new balance",
      callStack: ["deposit()", "└─ newBalance = 110 + 10 = 120"],
      eventLoop: [],
      webApis: [],
      callbackQueue: [],
      database: ["Req 2: Locked wallet row"],
      explanation: "Request 2 does its calculation with the updated balance. No race condition!",
    },
    {
      time: 19,
      description: "Request 2 updates and commits",
      callStack: ["deposit()", "└─ em.flush()", "└─ COMMIT"],
      eventLoop: [],
      webApis: [],
      callbackQueue: [],
      database: ["Req 2: UPDATE wallets SET balance=120 WHERE id=1", "Req 2: COMMIT"],
      explanation: "Request 2 completes successfully. Final balance is correct: 120.",
    },
    {
      time: 20,
      description: "Both requests complete successfully",
      callStack: [],
      eventLoop: [],
      webApis: [],
      callbackQueue: [],
      database: [],
      explanation:
        "Result: 2 deposits of $10 each = $20 increase. Pessimistic locking prevented race condition! ✅",
    },
  ];

  const stepsWithoutLock = [
    {
      time: 0,
      description: "Initial State - Server is idle, waiting for requests",
      callStack: [],
      eventLoop: [],
      webApis: [],
      callbackQueue: [],
      database: [],
      explanation: "The Node.js server is running. Event loop is spinning, checking for work.",
    },
    {
      time: 1,
      description: "Two HTTP requests arrive simultaneously",
      callStack: [],
      eventLoop: ["Request 1: POST /deposit", "Request 2: POST /deposit"],
      webApis: [],
      callbackQueue: [],
      database: [],
      explanation: "Both requests enter the event loop queue. They're waiting to be processed.",
    },
    {
      time: 2,
      description: "Event loop picks Request 1",
      callStack: ["deposit(walletId:1, amount:10)"],
      eventLoop: ["Request 2: POST /deposit"],
      webApis: [],
      callbackQueue: [],
      database: [],
      explanation:
        "Request 1's controller method is pushed to the call stack and starts executing.",
    },
    {
      time: 3,
      description: "Request 1 validates input",
      callStack: ["deposit()", "└─ if (amount <= 0)"],
      eventLoop: ["Request 2: POST /deposit"],
      webApis: [],
      callbackQueue: [],
      database: [],
      explanation: "Synchronous validation happens immediately in the call stack.",
    },
    {
      time: 4,
      description: "Request 1 starts transaction",
      callStack: ["deposit()", "└─ em.transactional()"],
      eventLoop: ["Request 2: POST /deposit"],
      webApis: [],
      callbackQueue: [],
      database: [],
      explanation: "Transaction wrapper begins. Still synchronous JavaScript code.",
    },
    {
      time: 5,
      description: "Request 1 issues database query (NO LOCK!)",
      callStack: [],
      eventLoop: ["Request 2: POST /deposit"],
      webApis: ["Request 1: await em.findOne() - DB Query"],
      callbackQueue: [],
      database: ["Req 1: SELECT * FROM wallets WHERE id=1"],
      explanation:
        "⚠️ NO LOCK! Just a regular SELECT. Query is sent to DB. Call stack is now EMPTY!",
    },
    {
      time: 6,
      description: "Event loop picks Request 2 (Call stack was empty!)",
      callStack: ["deposit(walletId:1, amount:10)"],
      eventLoop: [],
      webApis: ["Request 1: await em.findOne() - DB Query"],
      callbackQueue: [],
      database: ["Req 1: SELECT * FROM wallets WHERE id=1"],
      explanation:
        "Because Request 1 is waiting, Request 2 now executes! This is key to concurrency.",
    },
    {
      time: 7,
      description: "Request 2 validates input",
      callStack: ["deposit()", "└─ if (amount <= 0)"],
      eventLoop: [],
      webApis: ["Request 1: await em.findOne() - DB Query"],
      callbackQueue: [],
      database: ["Req 1: SELECT * FROM wallets WHERE id=1"],
      explanation:
        "Request 2 does its validation while Request 1 is still waiting for the database.",
    },
    {
      time: 8,
      description: "Request 2 also issues database query (NO LOCK!)",
      callStack: [],
      eventLoop: [],
      webApis: [
        "Request 1: await em.findOne() - DB Query",
        "Request 2: await em.findOne() - DB Query",
      ],
      callbackQueue: [],
      database: [
        "Req 1: SELECT * FROM wallets WHERE id=1",
        "Req 2: SELECT * FROM wallets WHERE id=1 (NO BLOCKING!)",
      ],
      explanation:
        "⚠️ CRITICAL: Both queries run INDEPENDENTLY! No lock means no waiting. Both will read the SAME balance!",
    },
    {
      time: 9,
      description: "🚨 RACE CONDITION: Both read balance = 100",
      callStack: [],
      eventLoop: [],
      webApis: [
        "Request 1: await em.findOne() - DB Query",
        "Request 2: await em.findOne() - DB Query",
      ],
      callbackQueue: [],
      database: ["Req 1: Read balance = 100", "Req 2: Read balance = 100 (SAME VALUE!)"],
      explanation:
        "🚨 RACE CONDITION DETECTED! Both requests read the same balance. One update will be lost!",
    },
    {
      time: 10,
      description: "Request 1 gets database response first",
      callStack: [],
      eventLoop: [],
      webApis: ["Request 2: await em.findOne() - DB Query"],
      callbackQueue: ["Request 1: Resume with wallet {balance: 100}"],
      database: ["Req 2: Read balance = 100"],
      explanation: "Database returns wallet data to Request 1. The callback goes to the queue.",
    },
    {
      time: 11,
      description: "Request 2 also gets database response",
      callStack: [],
      eventLoop: [],
      webApis: [],
      callbackQueue: [
        "Request 1: Resume with wallet {balance: 100}",
        "Request 2: Resume with wallet {balance: 100}",
      ],
      database: [],
      explanation:
        "Request 2 also gets the wallet with balance 100. Both have the SAME starting value!",
    },
    {
      time: 12,
      description: "Event loop picks Request 1's callback",
      callStack: ["deposit()", "└─ const wallet = {balance: 100}"],
      eventLoop: [],
      webApis: [],
      callbackQueue: ["Request 2: Resume with wallet {balance: 100}"],
      database: [],
      explanation: "Request 1 resumes execution with balance = 100.",
    },
    {
      time: 13,
      description: "Request 1 calculates new balance: 100 + 10 = 110",
      callStack: ["deposit()", "└─ newBalance = 110"],
      eventLoop: [],
      webApis: [],
      callbackQueue: ["Request 2: Resume with wallet {balance: 100}"],
      database: [],
      explanation: "Request 1 calculates: 100 + 10 = 110. This seems correct...",
    },
    {
      time: 14,
      description: "Request 1 simulates processing delay",
      callStack: [],
      eventLoop: [],
      webApis: ["Request 1: await simulateProcessing()"],
      callbackQueue: ["Request 2: Resume with wallet {balance: 100}"],
      database: [],
      explanation: "Request 1 awaits again. Call stack empties. Request 2 can now run.",
    },
    {
      time: 15,
      description: "Event loop picks Request 2's callback",
      callStack: ["deposit()", "└─ const wallet = {balance: 100}"],
      eventLoop: [],
      webApis: ["Request 1: await simulateProcessing()"],
      callbackQueue: [],
      database: [],
      explanation: "Request 2 resumes with the SAME balance = 100 that it read earlier!",
    },
    {
      time: 16,
      description: "Request 2 calculates new balance: 100 + 10 = 110",
      callStack: ["deposit()", "└─ newBalance = 110"],
      eventLoop: [],
      webApis: ["Request 1: await simulateProcessing()"],
      callbackQueue: [],
      database: [],
      explanation:
        "🚨 Request 2 ALSO calculates: 100 + 10 = 110. Same as Request 1! This is wrong!",
    },
    {
      time: 17,
      description: "Request 2 simulates processing",
      callStack: [],
      eventLoop: [],
      webApis: ["Request 1: await simulateProcessing()", "Request 2: await simulateProcessing()"],
      callbackQueue: [],
      database: [],
      explanation: "Both are now waiting. Soon they'll both try to write balance = 110.",
    },
    {
      time: 18,
      description: "Request 1 processing completes",
      callStack: [],
      eventLoop: [],
      webApis: ["Request 2: await simulateProcessing()"],
      callbackQueue: ["Request 1: Resume after delay"],
      database: [],
      explanation: "Request 1's delay completes first.",
    },
    {
      time: 19,
      description: "Request 1 updates balance to 110",
      callStack: ["deposit()", "└─ wallet.balance = 110", "└─ em.flush()"],
      eventLoop: [],
      webApis: ["Request 2: await simulateProcessing()"],
      callbackQueue: [],
      database: ["Req 1: UPDATE wallets SET balance=110 WHERE id=1"],
      explanation: "Request 1 writes balance = 110 to the database.",
    },
    {
      time: 20,
      description: "Request 1 commits transaction",
      callStack: ["deposit()", "└─ return {balance: 110}"],
      eventLoop: [],
      webApis: ["Request 2: await simulateProcessing()"],
      callbackQueue: [],
      database: ["Req 1: COMMIT - Balance is now 110"],
      explanation:
        "Request 1 commits. Balance in DB is now 110. Request 1 thinks everything is fine.",
    },
    {
      time: 21,
      description: "Request 2 processing completes",
      callStack: [],
      eventLoop: [],
      webApis: [],
      callbackQueue: ["Request 2: Resume after delay"],
      database: ["Balance = 110 in DB"],
      explanation: "Request 2's delay completes. It's about to overwrite the balance!",
    },
    {
      time: 22,
      description: "🚨 Request 2 overwrites with balance = 110",
      callStack: ["deposit()", "└─ wallet.balance = 110", "└─ em.flush()"],
      eventLoop: [],
      webApis: [],
      callbackQueue: [],
      database: ["Req 2: UPDATE wallets SET balance=110 WHERE id=1 (OVERWRITE!)"],
      explanation:
        "🚨 Request 2 writes balance = 110, OVERWRITING Request 1's update! Lost update!",
    },
    {
      time: 23,
      description: "💥 Request 2 commits - DEPOSIT LOST!",
      callStack: ["deposit()", "└─ return {balance: 110}"],
      eventLoop: [],
      webApis: [],
      callbackQueue: [],
      database: ["Req 2: COMMIT - Balance is 110"],
      explanation: "💥 Request 2 commits with balance = 110. One deposit was completely lost!",
    },
    {
      time: 24,
      description: "❌ RACE CONDITION RESULT: Data Corruption!",
      callStack: [],
      eventLoop: [],
      webApis: [],
      callbackQueue: [],
      database: ["Final Balance: 110 ❌ (Should be 120!)"],
      explanation:
        "❌ DISASTER: 2 deposits of $10 each, but balance only increased by $10. One deposit was lost forever! This is why we need database locks!",
    },
  ];

  const steps = mode === "with-lock" ? stepsWithLock : stepsWithoutLock;

  useEffect(() => {
    let timer;
    if (isPlaying && step < steps.length - 1) {
      timer = setTimeout(() => {
        setStep((s) => s + 1);
      }, speed);
    } else if (step >= steps.length - 1) {
      setIsPlaying(false);
    }
    return () => clearTimeout(timer);
  }, [isPlaying, step, speed]);

  const currentStep = steps[step];

  const resetAnimation = () => {
    setStep(0);
    setIsPlaying(false);
  };

  useEffect(() => {
    resetAnimation();
  }, [mode]);

  const renderStack = (items, title, color) => (
    <div className="flex-1 min-w-0">
      <div className={`${color} text-white px-3 py-2 rounded-t-lg font-semibold text-sm`}>
        {title}
      </div>
      <div className="border-2 border-gray-300 rounded-b-lg bg-white min-h-32 p-2">
        {items.length === 0 ? (
          <div className="text-gray-400 text-center py-4 text-sm">Empty</div>
        ) : (
          <div className="space-y-1">
            {items.map((item, idx) => (
              <div
                key={idx}
                className="bg-blue-50 border border-blue-200 px-3 py-2 rounded text-xs font-mono"
              >
                {item}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="w-full max-w-7xl mx-auto p-6 bg-gradient-to-br from-gray-50 to-gray-100 rounded-xl shadow-lg">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-800 mb-2">
          Node.js Concurrent Request Visualization
        </h1>
        <p className="text-gray-600 mb-4">
          Watch how two concurrent deposit requests are handled by Node.js and the database
        </p>

        {/* Mode Toggle */}
        <div className="flex gap-4 bg-white rounded-lg p-4 border-2 border-gray-300">
          <button
            onClick={() => setMode("with-lock")}
            className={`flex-1 py-3 px-4 rounded-lg font-semibold transition-all ${
              mode === "with-lock"
                ? "bg-green-600 text-white shadow-lg"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            ✅ With Pessimistic Locking (Correct)
          </button>
          <button
            onClick={() => setMode("without-lock")}
            className={`flex-1 py-3 px-4 rounded-lg font-semibold transition-all ${
              mode === "without-lock"
                ? "bg-red-600 text-white shadow-lg"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            ❌ Without Locking (Race Condition!)
          </button>
        </div>
      </div>

      <div className="bg-white rounded-lg p-4 mb-4 border-2 border-blue-200">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <div className="bg-blue-600 text-white px-3 py-1 rounded-full text-sm font-semibold">
              Step {step + 1} / {steps.length}
            </div>
            <div className="text-sm text-gray-600">Time: {currentStep.time}ms</div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setIsPlaying(!isPlaying)}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
            >
              {isPlaying ? <Pause size={16} /> : <Play size={16} />}
              {isPlaying ? "Pause" : "Play"}
            </button>
            <button
              onClick={() => resetAnimation()}
              className="bg-gray-600 hover:bg-gray-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
            >
              <RotateCcw size={16} />
              Reset
            </button>
          </div>
        </div>
        <div className="text-lg font-semibold text-gray-800 mb-2">{currentStep.description}</div>
        <div className="text-sm text-gray-700 bg-yellow-50 border border-yellow-200 rounded p-3">
          💡 {currentStep.explanation}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-4">
        {renderStack(currentStep.callStack, "📚 Call Stack", "bg-purple-600")}
        {renderStack(currentStep.eventLoop, "🔄 Event Loop Queue", "bg-green-600")}
      </div>

      <div className="grid grid-cols-2 gap-4 mb-4">
        {renderStack(currentStep.webApis, "⏰ Web APIs / Async Operations", "bg-orange-600")}
        {renderStack(currentStep.callbackQueue, "📬 Callback Queue", "bg-pink-600")}
      </div>

      <div className="mb-4">
        {renderStack(
          currentStep.database,
          "🗄️ PostgreSQL Database (Separate Process)",
          "bg-indigo-600",
        )}
      </div>

      <div className="bg-white rounded-lg p-4 border-2 border-gray-300">
        <h3 className="font-bold text-gray-800 mb-2">Speed Control</h3>
        <input
          type="range"
          min="500"
          max="3000"
          step="100"
          value={speed}
          onChange={(e) => setSpeed(Number(e.target.value))}
          className="w-full"
        />
        <div className="text-sm text-gray-600 text-center">{speed}ms per step</div>
      </div>

      <div className="mt-6 bg-blue-50 border-2 border-blue-200 rounded-lg p-4">
        <h3 className="font-bold text-blue-900 mb-2 flex items-center gap-2">
          <ChevronRight size={20} />
          Key Insights
        </h3>
        <ul className="space-y-2 text-sm text-gray-700">
          <li className="flex gap-2">
            <span className="text-blue-600">•</span>
            <span>
              <strong>Call Stack:</strong> Only ONE function executes at a time (single-threaded)
            </span>
          </li>
          <li className="flex gap-2">
            <span className="text-blue-600">•</span>
            <span>
              <strong>await keyword:</strong> Pauses execution, empties call stack, allows other
              code to run
            </span>
          </li>
          <li className="flex gap-2">
            <span className="text-blue-600">•</span>
            <span>
              <strong>Database:</strong> Separate multi-threaded process that can handle multiple
              queries simultaneously
            </span>
          </li>
          {mode === "with-lock" && (
            <>
              <li className="flex gap-2">
                <span className="text-green-600">✓</span>
                <span>
                  <strong>Pessimistic Lock:</strong> Database-level mechanism that makes Request 2
                  WAIT until Request 1 completes
                </span>
              </li>
              <li className="flex gap-2">
                <span className="text-green-600">✓</span>
                <span>
                  <strong>Result:</strong> Both requests are "in progress" but only one accesses the
                  locked resource at a time
                </span>
              </li>
            </>
          )}
          {mode === "without-lock" && (
            <>
              <li className="flex gap-2">
                <span className="text-red-600">✗</span>
                <span>
                  <strong>No Lock:</strong> Both queries execute independently and read the same
                  balance
                </span>
              </li>
              <li className="flex gap-2">
                <span className="text-red-600">✗</span>
                <span>
                  <strong>Lost Update:</strong> Second request overwrites first request's update -
                  one deposit is lost!
                </span>
              </li>
            </>
          )}
        </ul>
      </div>

      {mode === "without-lock" && (
        <div className="mt-4 bg-red-50 border-2 border-red-200 rounded-lg p-4">
          <h3 className="font-bold text-red-900 mb-2">🚨 Race Condition Explained:</h3>
          <div className="space-y-2 text-sm text-gray-700">
            <p>
              <strong>Timeline of Disaster:</strong>
            </p>
            <ol className="list-decimal ml-6 space-y-1">
              <li>
                Request 1 reads balance = <strong>$100</strong>
              </li>
              <li>
                Request 2 reads balance = <strong>$100</strong> (same value!)
              </li>
              <li>
                Request 1 calculates: 100 + 10 = <strong>$110</strong>
              </li>
              <li>
                Request 2 calculates: 100 + 10 = <strong>$110</strong> (also $110!)
              </li>
              <li>
                Request 1 writes <strong>$110</strong> to database
              </li>
              <li>
                Request 2 writes <strong>$110</strong> to database (overwrites Request 1!)
              </li>
            </ol>
            <p className="font-bold text-red-600 mt-2">
              Result: Final balance is $110, but it should be $120. One $10 deposit was lost!
            </p>
          </div>
        </div>
      )}

      {mode === "with-lock" && (
        <div className="mt-4 bg-green-50 border-2 border-green-200 rounded-lg p-4">
          <h3 className="font-bold text-green-900 mb-2">✅ Pessimistic Locking Solution:</h3>
          <div className="space-y-2 text-sm text-gray-700">
            <p>
              <strong>How It Works:</strong>
            </p>
            <ol className="list-decimal ml-6 space-y-1">
              <li>
                Request 1 locks the wallet row with{" "}
                <code className="bg-gray-200 px-1 rounded">SELECT ... FOR UPDATE</code>
              </li>
              <li>
                Request 2 tries to lock the same row but must <strong>WAIT</strong>
              </li>
              <li>
                Request 1 reads balance = <strong>$100</strong>, calculates <strong>$110</strong>,
                writes it, and commits
              </li>
              <li>Lock is released! Request 2 can now proceed</li>
              <li>
                Request 2 reads the updated balance = <strong>$110</strong>, calculates{" "}
                <strong>$120</strong>, and writes it
              </li>
            </ol>
            <p className="font-bold text-green-600 mt-2">
              Result: Final balance is $120. Both deposits are recorded correctly!
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default NodeJsConcurrencyViz;
