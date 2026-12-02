import { MathMissionDifficulty, MathProblem } from "./mission.types";
import { createSeededRandom } from "./random";

type Operation = "+" | "-" | "x" | "/";

function integerInRange(
  random: () => number,
  min: number,
  max: number
) {
  return Math.floor(random() * (max - min + 1)) + min;
}

function formatProblem(
  id: string,
  left: number,
  operation: Operation,
  right: number,
  answer: number
): MathProblem {
  return {
    id,
    expression: `${left} ${operation} ${right}`,
    answer,
  };
}

function generateVeryEasy(random: () => number, id: string) {
  const operation = random() > 0.5 ? "+" : "-";
  const left = integerInRange(random, 1, 20);
  const right = integerInRange(random, 1, 20);

  if (operation === "+") {
    return formatProblem(id, left, "+", right, left + right);
  }

  return formatProblem(
    id,
    Math.max(left, right),
    "-",
    Math.min(left, right),
    Math.abs(left - right)
  );
}

function generateEasy(random: () => number, id: string) {
  const operation = random() > 0.5 ? "+" : "-";
  const left = integerInRange(random, 10, 99);
  const right = integerInRange(random, 10, 99);

  if (operation === "+") {
    return formatProblem(id, left, "+", right, left + right);
  }

  return formatProblem(id, left, "-", right, left - right);
}

function generateMedium(random: () => number, id: string) {
  if (random() > 0.5) {
    const left = integerInRange(random, 2, 12);
    const right = integerInRange(random, 2, 12);
    return formatProblem(id, left, "x", right, left * right);
  }

  const right = integerInRange(random, 2, 12);
  const answer = integerInRange(random, 2, 12);
  return formatProblem(id, right * answer, "/", right, answer);
}

function generateHard(random: () => number, id: string) {
  if (random() > 0.5) {
    const left = integerInRange(random, 12, 29);
    const right = integerInRange(random, 11, 24);
    return formatProblem(id, left, "x", right, left * right);
  }

  const first = integerInRange(random, 20, 99);
  const second = integerInRange(random, 6, 18);
  const third = integerInRange(random, 5, 30);

  return {
    id,
    expression: `${first} + ${second} x ${third}`,
    answer: first + second * third,
  };
}

function generateHell(random: () => number, id: string) {
  const first = integerInRange(random, 30, 150);
  const second = integerInRange(random, 12, 35);
  const third = integerInRange(random, 8, 28);
  const fourth = integerInRange(random, 10, 90);

  if (random() > 0.5) {
    return {
      id,
      expression: `${first} + ${second} x ${third} - ${fourth}`,
      answer: first + second * third - fourth,
    };
  }

  const divisor = integerInRange(random, 2, 12);
  const quotient = integerInRange(random, 8, 24);

  return {
    id,
    expression: `${first} - ${divisor * quotient} / ${divisor} + ${third}`,
    answer: first - quotient + third,
  };
}

export function generateMathProblemSet({
  alarmId,
  nextFireDateISO,
  difficulty,
  problemCount,
}: {
  alarmId: string;
  nextFireDateISO: string | null;
  difficulty: MathMissionDifficulty;
  problemCount: number;
}) {
  const safeProblemCount = Math.max(1, Math.min(50, problemCount));
  const random = createSeededRandom(
    `${alarmId}:${nextFireDateISO ?? "unscheduled"}:${difficulty}:${safeProblemCount}`
  );

  return Array.from({ length: safeProblemCount }, (_, index) => {
    const id = `${difficulty.toLowerCase()}-${index + 1}`;

    switch (difficulty) {
      case "EASY":
        return generateEasy(random, id);
      case "MEDIUM":
        return generateMedium(random, id);
      case "HARD":
        return generateHard(random, id);
      case "HELL":
        return generateHell(random, id);
      case "VERY_EASY":
      default:
        return generateVeryEasy(random, id);
    }
  });
}
