import type { LLMPrompt, LLMProvider } from '../types';

/**
 * Offline "demo mode" provider used when no API key is configured.
 * It returns a hand-written question bank in the SAME raw JSON format an LLM returns
 * (correct answer always first, like a lazy model) so the full parse → validate →
 * shuffle pipeline is exercised and the app is fully playable without any key.
 */

type MCQ = [question: string, correct: string, d1: string, d2: string, d3: string, explanation: string];
type TF = [statement: string, isTrue: boolean, explanation: string];

interface Bank {
  title: string;
  keywords: string[];
  mcq: MCQ[];
  tf: TF[];
}

const BANKS: Bank[] = [
  {
    title: 'JavaScript Essentials',
    keywords: ['javascript', 'js', 'react', 'node', 'web', 'frontend', 'typescript'],
    mcq: [
      [
        'What does `typeof null` return in JavaScript?',
        '"object"',
        '"null"',
        '"undefined"',
        '"number"',
        'A long-standing quirk: null is reported as "object".',
      ],
      [
        'Which keyword declares a block-scoped variable that cannot be reassigned?',
        'const',
        'var',
        'let',
        'static',
        'const is block-scoped and prevents reassignment of the binding.',
      ],
      [
        'What is the result of `[1, 2, 3].map(n => n * 2)`?',
        '[2, 4, 6]',
        '[1, 2, 3, 1, 2, 3]',
        '12',
        '[1, 4, 9]',
        'map returns a new array with the callback applied to each element.',
      ],
      [
        'Which method converts a JSON string into a JavaScript object?',
        'JSON.parse()',
        'JSON.stringify()',
        'Object.from()',
        'JSON.toObject()',
        'JSON.parse deserialises a JSON string.',
      ],
      [
        'What does the `===` operator check?',
        'Value and type equality',
        'Only value equality',
        'Reference to the same prototype',
        'Assignment',
        'Strict equality compares without type coercion.',
      ],
      [
        'Which of these runs a callback after the current call stack is empty, before timers?',
        'A resolved Promise (microtask)',
        'setTimeout(fn, 0)',
        'setInterval(fn, 0)',
        'requestAnimationFrame',
        'Microtasks run before the next macrotask such as timers.',
      ],
      [
        'What does `Array.prototype.reduce` return?',
        'A single accumulated value',
        'Always a new array',
        'A boolean',
        'The original array',
        'reduce folds the array into one accumulated value.',
      ],
      [
        'Which HTTP method is idempotent and typically used to fully replace a resource?',
        'PUT',
        'POST',
        'PATCH',
        'CONNECT',
        'PUT replaces a resource and repeating it has the same effect.',
      ],
      [
        'In React, which hook stores state inside a function component?',
        'useState',
        'useEffect',
        'useMemo',
        'useRef',
        'useState returns a state value and a setter.',
      ],
      [
        'What is a closure in JavaScript?',
        'A function that remembers variables from its outer scope',
        'A way to close a browser tab',
        'A method to end a loop early',
        'A sealed object',
        'Closures capture the lexical environment where they were created.',
      ],
    ],
    tf: [
      [
        'JavaScript is single-threaded but uses an event loop for asynchronous work.',
        true,
        'The event loop lets one thread handle async callbacks.',
      ],
      [
        '`let` variables are hoisted and can be safely used before their declaration.',
        false,
        'They are in the temporal dead zone until declared.',
      ],
      ['NaN === NaN evaluates to true.', false, 'NaN is the only value not equal to itself.'],
    ],
  },
  {
    title: 'Python Power Quiz',
    keywords: ['python', 'django', 'flask', 'pandas', 'numpy', 'ml', 'machine learning', 'data science'],
    mcq: [
      [
        'What is the output of `len("hello")` in Python?',
        '5',
        '4',
        '6',
        'Error',
        'len returns the number of characters.',
      ],
      [
        'Which data type is immutable in Python?',
        'tuple',
        'list',
        'dict',
        'set',
        'Tuples cannot be modified after creation.',
      ],
      [
        'What does `[x**2 for x in range(3)]` produce?',
        '[0, 1, 4]',
        '[1, 4, 9]',
        '[0, 2, 4]',
        '[0, 1, 2]',
        'range(3) yields 0, 1, 2 which are squared.',
      ],
      [
        'Which keyword creates a generator function?',
        'yield',
        'return',
        'async',
        'lambda',
        'A function containing yield returns a generator.',
      ],
      [
        'What does PEP 8 describe?',
        'Style guidelines for Python code',
        'The Python package manager',
        'A web framework',
        'The garbage collector',
        'PEP 8 is the official Python style guide.',
      ],
      [
        'Which statement correctly opens a file and closes it automatically?',
        'with open("f.txt") as f:',
        'open("f.txt").close()',
        'file = open("f.txt", auto=True)',
        'using open("f.txt") as f:',
        'The with statement uses a context manager.',
      ],
      [
        'What is `__init__` used for in a class?',
        'Initialising a new instance',
        'Deleting an object',
        'Importing a module',
        'Declaring a static method',
        '__init__ runs when an object is created.',
      ],
      [
        'Which library is most commonly used for DataFrames?',
        'pandas',
        'requests',
        'flask',
        'pytest',
        'pandas provides the DataFrame structure.',
      ],
      [
        'What does the GIL in CPython limit?',
        'Parallel execution of Python bytecode in threads',
        'The number of imports',
        'Memory usage per process',
        'Recursion depth',
        'Only one thread runs Python bytecode at a time.',
      ],
      ['What is the result of `3 // 2` in Python 3?', '1', '1.5', '2', '0', '// is floor division.'],
    ],
    tf: [
      ['Python uses indentation to define code blocks.', true, 'Whitespace is syntactically significant in Python.'],
      ['A Python dictionary can use a list as a key.', false, 'Keys must be hashable; lists are not.'],
      [
        '`is` checks whether two variables refer to the same object.',
        true,
        '`is` tests identity, `==` tests equality.',
      ],
    ],
  },
  {
    title: 'Data Structures & Algorithms Sprint',
    keywords: [
      'dsa',
      'algorithm',
      'data structure',
      'graph',
      'tree',
      'sorting',
      'leetcode',
      'array',
      'dynamic programming',
      'dp',
    ],
    mcq: [
      [
        'What is the time complexity of binary search on a sorted array?',
        'O(log n)',
        'O(n)',
        'O(n log n)',
        'O(1)',
        'The search space halves each step.',
      ],
      [
        'Which data structure uses LIFO order?',
        'Stack',
        'Queue',
        'Heap',
        'Linked list',
        'Last In, First Out describes a stack.',
      ],
      [
        'Which traversal visits a BST in sorted order?',
        'In-order',
        'Pre-order',
        'Post-order',
        'Level-order',
        'Left, node, right yields ascending order in a BST.',
      ],
      [
        'Which algorithm finds shortest paths with non-negative edge weights?',
        "Dijkstra's algorithm",
        "Kruskal's algorithm",
        'Depth-first search',
        'Topological sort',
        'Dijkstra greedily expands the closest vertex.',
      ],
      [
        'What is the average time complexity of lookup in a hash table?',
        'O(1)',
        'O(log n)',
        'O(n)',
        'O(n²)',
        'Hashing gives constant average-time access.',
      ],
      [
        'Which sorting algorithm has worst-case O(n log n) and sorts in place?',
        'Heap sort',
        'Quick sort',
        'Merge sort',
        'Counting sort',
        'Heap sort is in place with guaranteed O(n log n).',
      ],
      [
        'BFS on an unweighted graph is ideal for finding…',
        'The shortest path in number of edges',
        'A minimum spanning tree',
        'Strongly connected components',
        'A topological order',
        'BFS explores level by level.',
      ],
      [
        'Which technique solves overlapping subproblems by storing results?',
        'Dynamic programming',
        'Greedy',
        'Backtracking',
        'Divide and conquer',
        'DP memoises or tabulates subproblem results.',
      ],
      [
        'What is the space complexity of an adjacency matrix for V vertices?',
        'O(V²)',
        'O(V + E)',
        'O(E)',
        'O(V log V)',
        'It stores a V × V grid.',
      ],
      [
        'Which data structure efficiently returns the minimum element repeatedly?',
        'Min-heap',
        'Stack',
        'Singly linked list',
        'Hash set',
        'A min-heap gives O(1) peek and O(log n) pop.',
      ],
    ],
    tf: [
      ['A queue follows First In, First Out (FIFO) order.', true, 'Elements leave in the order they arrived.'],
      ['Quick sort always runs in O(n log n) time.', false, 'Its worst case is O(n²) with bad pivots.'],
      ['Every tree is a graph, but not every graph is a tree.', true, 'Trees are connected acyclic graphs.'],
    ],
  },
  {
    title: 'Computer Science General Knowledge',
    keywords: [],
    mcq: [
      [
        'What does CPU stand for?',
        'Central Processing Unit',
        'Computer Personal Unit',
        'Central Program Utility',
        'Core Processing Upload',
        'The CPU executes program instructions.',
      ],
      [
        'Which protocol secures web traffic with encryption?',
        'HTTPS',
        'FTP',
        'HTTP',
        'SMTP',
        'HTTPS is HTTP over TLS.',
      ],
      ['How many bits are in one byte?', '8', '4', '16', '10', 'A byte is 8 bits.'],
      [
        'Who created the Git version control system?',
        'Linus Torvalds',
        'Bill Gates',
        'Guido van Rossum',
        'Tim Berners-Lee',
        'Linus Torvalds wrote Git in 2005 for Linux kernel development.',
      ],
      [
        'What does SQL stand for?',
        'Structured Query Language',
        'Simple Question Language',
        'Sequential Query Logic',
        'Standard Queue List',
        'SQL is used to query relational databases.',
      ],
      [
        'Which number system do computers use internally?',
        'Binary',
        'Decimal',
        'Roman',
        'Base 12',
        'Hardware works with two states: 0 and 1.',
      ],
      [
        'What is the main purpose of an operating system?',
        'Manage hardware and provide services to programs',
        'Browse the internet',
        'Write documents',
        'Compile only C code',
        'The OS abstracts and manages hardware resources.',
      ],
      [
        'What does "RAM" lose when power is turned off?',
        'Its stored data',
        'Its physical size',
        'Its clock speed',
        'Nothing',
        'RAM is volatile memory.',
      ],
      [
        'Which of these is a NoSQL database?',
        'MongoDB',
        'PostgreSQL',
        'MySQL',
        'SQLite',
        'MongoDB is a document database.',
      ],
      [
        'What does an IP address identify?',
        'A device on a network',
        'A website’s owner',
        'A programming language',
        'A file type',
        'IP addresses route packets to devices.',
      ],
    ],
    tf: [
      ['An SSD has no moving parts.', true, 'SSDs store data in flash memory.'],
      ['HTML is a programming language.', false, 'HTML is a markup language.'],
      [
        'The first computer programmer is often considered to be Ada Lovelace.',
        true,
        'She wrote an algorithm for the Analytical Engine.',
      ],
    ],
  },
];

export class MockProvider implements LLMProvider {
  readonly name = 'mock';
  readonly model = 'demo-question-bank';
  readonly isDemo = true;

  async generateJSON(prompt: LLMPrompt): Promise<string> {
    const user = prompt.user;
    const count = Number(/Create exactly (\d+)/.exec(user)?.[1] ?? 10);
    const topic = (/Topic: (.*)/.exec(user)?.[1] ?? '').toLowerCase();
    const onlyTF = user.includes('only "true_false"');
    const allowTF = onlyTF || user.includes('"true_false" (about');
    const avoid = new Set(
      user
        .split('\n')
        .filter((l) => l.startsWith('- '))
        .map((l) => l.slice(2).trim().toLowerCase()),
    );

    const bank = BANKS.find((b) => b.keywords.some((k) => topic.includes(k))) ?? (BANKS[BANKS.length - 1] as Bank);

    const mcq = onlyTF
      ? []
      : bank.mcq.map(([question, correct, d1, d2, d3, explanation]) => ({
          type: 'mcq',
          question,
          options: [correct, d1, d2, d3],
          correctIndex: 0,
          explanation,
        }));
    const tf = allowTF
      ? bank.tf.map(([question, isTrue, explanation]) => ({
          type: 'true_false',
          question,
          options: ['True', 'False'],
          correctIndex: isTrue ? 0 : 1,
          explanation,
        }))
      : [];

    // Interleave roughly 3 MCQ : 1 TF when both are allowed.
    const pool: Array<(typeof mcq)[number] | (typeof tf)[number]> = [];
    while (mcq.length || tf.length) {
      pool.push(...mcq.splice(0, 3));
      if (tf.length) pool.push(tf.shift()!);
    }

    const questions = pool.filter((q) => !avoid.has(q.question.toLowerCase())).slice(0, count);
    // Simulate a little network latency so the UI loading state is visible.
    await new Promise((r) => setTimeout(r, 600));
    return JSON.stringify({ title: bank.title, questions });
  }
}
