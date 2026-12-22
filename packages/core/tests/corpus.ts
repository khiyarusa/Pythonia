// Deterministic 500-program Python conformance corpus (Stage 22).
// Every program targets supported constructs that must import, export, compile
// and round-trip with normalized AST parity.

export interface CorpusProgram {
  name: string;
  code: string;
}

export function buildConformanceCorpus(): CorpusProgram[] {
  const out: CorpusProgram[] = [];
  const add = (name: string, code: string) => {
    out.push({ name, code: code.endsWith("\n") ? code : code + "\n" });
  };

  // 1) Pattern matching: 60 programs
  for (let i = 0; i < 60; i++) {
    const fn = `classify_${i}`;
    const variant = i % 6;
    if (variant === 0) {
      add(`match-literal-${i}`, `def ${fn}(x):\n    match x:\n        case 0:\n            return "zero"\n        case ${i + 1}:\n            return "hit-${i}"\n        case _:\n            return "other"\n`);
    } else if (variant === 1) {
      add(`match-sequence-${i}`, `def ${fn}(value):\n    match value:\n        case [first, second] if first > second:\n            return first - second\n        case [first, *middle, last]:\n            return first + last + len(middle)\n        case (${i}, name):\n            return name\n        case _:\n            return None\n`);
    } else if (variant === 2) {
      add(`match-mapping-${i}`, `def ${fn}(data):\n    match data:\n        case {"kind": "item", "value": v}:\n            return v\n        case {"kind": "pair", "left": a, "right": b}:\n            return a + b\n        case {**rest}:\n            return len(rest) + ${i}\n`);
    } else if (variant === 3) {
      add(`match-class-${i}`, `class Point${i}:\n    __slots__ = ("x", "y")\n    def __init__(self, x, y):\n        self.x = x\n        self.y = y\n\ndef ${fn}(shape):\n    match shape:\n        case Point${i}(x=px, y=py) if px == py:\n            return px + py\n        case Point${i}(x=px, y=py):\n            return px * py + ${i}\n        case _:\n            return -1\n`);
    } else if (variant === 4) {
      add(`match-or-${i}`, `def ${fn}(token):\n    match token:\n        case None | "none":\n            return ${i}\n        case True | 1:\n            return "one"\n        case str() as text:\n            return text.upper()\n        case _:\n            return "unknown"\n`);
    } else {
      add(`match-nested-${i}`, `def ${fn}(items):\n    result = 0\n    for item in items:\n        match item:\n            case [a, [b, c]]:\n                result += a + b + c\n            case {"nested": {"n": number}}:\n                result += number\n            case _:\n                result += 1\n    return result + ${i}\n`);
    }
  }

  // 2) Descriptors, metaclasses, properties, slots, ABCs: 60 programs
  for (let i = 0; i < 60; i++) {
    const variant = i % 4;
    if (variant === 0) {
      add(`metaclass-${i}`, `class Meta${i}(type):\n    def __new__(mcls, name, bases, namespace):\n        namespace["tag"] = "meta-${i}"\n        return super().__new__(mcls, name, bases, namespace)\n\nclass Thing${i}(metaclass=Meta${i}):\n    value = ${i}\n`);
    } else if (variant === 1) {
      add(`descriptor-${i}`, `class Positive${i}:\n    def __set_name__(self, owner, name):\n        self.name = name\n    def __get__(self, obj, owner=None):\n        if obj is None:\n            return self\n        return getattr(obj, "_" + self.name, ${i})\n    def __set__(self, obj, value):\n        if value < 0:\n            raise ValueError("negative")\n        setattr(obj, "_" + self.name, value)\n\nclass Model${i}:\n    amount = Positive${i}()\n`);
    } else if (variant === 2) {
      add(`property-${i}`, `class Temperature${i}:\n    __slots__ = ("_c",)\n    def __init__(self, celsius):\n        self._c = celsius\n    @property\n    def fahrenheit(self):\n        return self._c * 9 / 5 + ${i}\n    @fahrenheit.setter\n    def fahrenheit(self, value):\n        self._c = (value - ${i}) * 5 / 9\n`);
    } else {
      add(`abc-${i}`, `from abc import ABC, abstractmethod\n\nclass Shape${i}(ABC):\n    @abstractmethod\n    def area(self) -> float:\n        raise NotImplementedError\n    @abstractmethod\n    def describe(self) -> str:\n        return "shape-${i}"\n\nclass Square${i}(Shape${i}):\n    def __init__(self, side: float):\n        self.side = side\n    def area(self) -> float:\n        return self.side * self.side + ${i}\n    def describe(self) -> str:\n        return f"square {self.side}"\n`);
    }
  }

  // 3) Advanced dataclasses: 30 programs
  for (let i = 0; i < 30; i++) {
    const options = [
      "(frozen=True, slots=True)",
      "(slots=True, kw_only=True)",
      "(frozen=True, order=True)",
      "(eq=True, slots=True)",
      "",
    ][i % 5];
    add(`dataclass-${i}`, `from dataclasses import dataclass, field\n\n@dataclass${options}\nclass Config${i}:\n    name: str = "cfg-${i}"\n    tags: list[str] = field(default_factory=list)\n    count: int = ${i % 7}\n\n    def label(self) -> str:\n        return f"{self.name}:{len(self.tags)}:{self.count}"\n`);
  }

  // 4) Typing: Protocol, TypedDict, Literal, Self: 40 programs
  for (let i = 0; i < 40; i++) {
    const variant = i % 4;
    if (variant === 0) {
      add(`typing-protocol-${i}`, `from typing import Protocol\n\nclass Reader${i}(Protocol):\n    def read(self) -> str:\n        pass\n    def close(self) -> None:\n        pass\n\ndef consume${i}(reader: Reader${i}) -> str:\n    return reader.read() + "-${i}"\n`);
    } else if (variant === 1) {
      add(`typing-typeddict-${i}`, `from typing import Literal, TypedDict\n\nclass Item${i}(TypedDict):\n    kind: Literal["a", "b", "${i % 3}"]\n    count: int\n    label: str\n\ndef make${i}() -> Item${i}:\n    return {"kind": "a", "count": ${i}, "label": "item-${i}"}\n`);
    } else if (variant === 2) {
      add(`typing-self-${i}`, `from typing import Self\n\nclass Builder${i}:\n    def __init__(self) -> None:\n        self.name = ""\n    def named(self, name: str) -> Self:\n        self.name = name\n        return self\n    def build(self) -> str:\n        return f"builder-${i}:{self.name}"\n`);
    } else {
      add(`typing-literal-${i}`, `from typing import Literal, Optional\n\nMode${i} = Literal["fast", "safe", "${i % 5}"]\n\ndef pick${i}(mode: Mode${i}) -> Optional[str]:\n    if mode == "fast":\n        return "speed-${i}"\n    return None\n`);
    }
  }

  // 5) contextlib / functools / itertools: 50 programs
  for (let i = 0; i < 50; i++) {
    const variant = i % 5;
    if (variant === 0) {
      add(`contextlib-${i}`, `from contextlib import contextmanager, suppress\n\n@contextmanager\ndef tag${i}(name):\n    print(f"<{name}>")\n    try:\n        yield name\n    finally:\n        print(f"</{name}>")\n\ndef run${i}():\n    with suppress(ValueError):\n        int("not-a-number-${i}")\n    with tag${i}("block-${i}") as value:\n        return value\n`);
    } else if (variant === 1) {
      add(`functools-${i}`, `from functools import lru_cache, partial, reduce\n\n@lru_cache(maxsize=${4 + (i % 5)})\ndef fib${i}(n: int) -> int:\n    return n if n < 2 else fib${i}(n - 1) + fib${i}(n - 2)\n\nadd${i} = partial(lambda a, b: a + b, ${i})\nvalues${i} = reduce(lambda a, b: a + b, range(${i % 6 + 2}), 0)\n`);
    } else if (variant === 2) {
      add(`itertools-chain-${i}`, `from itertools import chain, islice\n\nflat${i} = list(islice(chain.from_iterable([[1, 2], [${i}, 4], [5]]), ${i % 4 + 3}))\n`);
    } else if (variant === 3) {
      add(`itertools-groupby-${i}`, `from itertools import groupby\n\ndata${i} = [("a", ${i}), ("a", ${i + 1}), ("b", ${i + 2})]\ngrouped${i} = {key: list(group) for key, group in groupby(data${i}, key=lambda pair: pair[0])}\n`);
    } else {
      add(`itertools-product-${i}`, `from itertools import accumulate, product, tee\n\na${i}, b${i} = tee(range(${i % 3 + 2}))\npairs${i} = list(product(a${i}, repeat=2))\nsums${i} = list(accumulate(b${i}))\n`);
    }
  }

  // 6) Decorators with args, star args, walrus, f-string specs: 90 programs
  for (let i = 0; i < 90; i++) {
    const variant = i % 6;
    if (variant === 0) {
      add(`decorator-args-${i}`, `import functools\n\ndef repeat${i}(times=${i % 4 + 1}):\n    def deco(fn):\n        @functools.wraps(fn)\n        def wrapper(*args, **kwargs):\n            return [fn(*args, **kwargs) for _ in range(times)]\n        return wrapper\n    return deco\n\n@repeat${i}(times=${i % 3 + 2})\ndef greet${i}(name):\n    return f"hi {name} ${i}"\n`);
    } else if (variant === 1) {
      add(`star-args-${i}`, `def combine${i}(first, /, second=${i}, *args, flag=True, **kwargs):\n    total = first + second\n    for item in args:\n        total += item\n    return total, flag, kwargs\n\nresult${i} = combine${i}(${i}, ${i + 1}, *[2, 3], flag=False, extra="${i}")\n`);
    } else if (variant === 2) {
      add(`walrus-${i}`, `values${i} = [${i}, ${i + 1}, ${i + 2}, ${i + 3}]\nif (count${i} := len(values${i})) > 2:\n    total${i} = sum(values${i}) + count${i}\nwhile (remaining${i} := len(values${i})) > 0:\n    values${i}.pop()\n`);
    } else if (variant === 3) {
      add(`fstring-spec-${i}`, `value${i} = ${i + 0.25}\nname${i} = "item-${i}"\ntext${i} = f"{value${i}:.2f} {name${i}:>10} {value${i}=!r} {value${i}:0${i % 4 + 2}d}"\n`);
    } else if (variant === 4) {
      add(`comprehension-${i}`, `pairs${i} = [(n, m) for n in range(${i % 4 + 2}) for m in range(3) if (total${i} := n + m) > ${i % 3}]\nsquares${i} = {n: n * n for n in range(${i % 5 + 2})}\nunique${i} = {n % 3 for n in range(${i % 4 + 4})}\ngen${i} = sum(n for n in range(${i % 5 + 2}) if n % 2 == ${i % 2})\n`);
    } else {
      add(`lambda-call-${i}`, `scale${i} = lambda value, factor=${i % 3 + 1}, *rest, **options: value * factor + len(rest) + len(options)\nanswer${i} = scale${i}(${i}, ${i % 2 + 1}, 1, 2, bonus=3)\n`);
    }
  }

  // 7) Mixed generated programs (loops, functions, classes, try/with): 170 programs
  for (let i = 0; i < 170; i++) {
    const seed = i + 1;
    const variant = i % 5;
    if (variant === 0) {
      add(`generated-loop-${i}`, `def sum_evens_${i}(limit: int) -> int:\n    total = 0\n    for number in range(limit):\n        if number % 2 == 0:\n            total += number\n        else:\n            total += ${seed % 3}\n    return total\n\nprint(sum_evens_${i}(${seed + 3}))\n`);
    } else if (variant === 1) {
      add(`generated-class-${i}`, `class Counter${i}:\n    step = ${seed % 5 + 1}\n    def __init__(self, start: int = 0):\n        self.value = start\n    def bump(self, times: int = 1) -> int:\n        for _ in range(times):\n            self.value += self.step\n        return self.value\n\ncounter${i} = Counter${i}(${i})\nprint(counter${i}.bump(${seed % 4 + 1}))\n`);
    } else if (variant === 2) {
      add(`generated-try-${i}`, `import math\n\ndef safe_root_${i}(value: float) -> float:\n    try:\n        if value < 0:\n            raise ValueError("negative")\n        return math.sqrt(value + ${i})\n    except ValueError:\n        return float(${i})\n    finally:\n        pass\n\nprint(f"{safe_root_${i}(${i}):.3f}")\n`);
    } else if (variant === 3) {
      add(`generated-with-${i}`, `from contextlib import contextmanager\n\n@contextmanager\ndef scope${i}(name):\n    yield f"{name}-${i}"\n\ndef collect_${i}():\n    items = []\n    with scope${i}("a") as first, scope${i}("b") as second:\n        items.append(first)\n        items.append(second)\n    return items\n\nprint(collect_${i}())\n`);
    } else {
      add(`generated-dict-${i}`, `def lookup_${i}(mapping, key):\n    match mapping:\n        case {"a": value, **rest} if key in mapping:\n            return value + len(rest)\n        case _:\n            return "missing-${i}"\n\nprint(lookup_${i}({"a": ${seed}, "b": ${seed + 1}}, "a"))\n`);
    }
  }

  return out;
}

export const CONFORMANCE_CORPUS: CorpusProgram[] = buildConformanceCorpus();
