const SIDELESS_ROLES = new Set(["GK", "DM", "ST"]);

const ROLE_ORDER: readonly string[] = ["D", "WB", "M", "AM"];

const SIDE_ORDER: readonly string[] = ["R", "L", "C"];

function parseToken(token: string): [role: string, side: string] {
  const idx = token.indexOf("_");
  if (idx === -1) {
    return [token, ""];
  }
  return [token.slice(0, idx), token.slice(idx + 1)];
}

function formatSides(sides: Set<string>): string {
  const ordered: string[] = [];
  for (const s of SIDE_ORDER) {
    if (sides.has(s)) {
      ordered.push(s);
    }
  }
  return ordered.join("");
}

function sidesEqual(a: Set<string>, b: Set<string>): boolean {
  if (a.size !== b.size) {
    return false;
  }
  for (const s of a) {
    if (!b.has(s)) {
      return false;
    }
  }
  return true;
}

function buildRoleSides(positions: string[]): {
  roleSides: Map<string, Set<string>>;
  sideless: string[];
} {
  const roleSides = new Map<string, Set<string>>();
  const sideless: string[] = [];

  for (const token of positions) {
    const [role, side] = parseToken(token);
    if (SIDELESS_ROLES.has(role)) {
      sideless.push(role);
    } else if (side) {
      let set = roleSides.get(role);
      if (!set) {
        set = new Set();
        roleSides.set(role, set);
      }
      set.add(side);
    }
  }

  return { roleSides, sideless };
}

function buildGroups(roleSides: Map<string, Set<string>>): string[] {
  const groups: string[] = [];
  let i = 0;

  while (i < ROLE_ORDER.length) {
    const role = ROLE_ORDER[i];
    const sides = roleSides.get(role);
    if (!sides) {
      i++;
      continue;
    }

    const combo = [role];
    let j = i + 1;

    while (j < ROLE_ORDER.length) {
      const nextRole = ROLE_ORDER[j];
      const nextSides = roleSides.get(nextRole);
      if (!(nextSides && sidesEqual(nextSides, sides))) {
        break;
      }
      combo.push(nextRole);
      j++;
    }

    groups.push(`${combo.join("/")} (${formatSides(sides)})`);
    i = j;
  }

  return groups;
}

function assembleOutput(groups: string[], sideless: string[]): string[] {
  const result: string[] = [];

  if (sideless.includes("GK")) {
    result.push("GK");
  }

  for (const g of groups) {
    if (g.startsWith("D") || g.startsWith("WB")) {
      result.push(g);
    }
  }

  if (sideless.includes("DM")) {
    result.push("DM");
  }

  for (const g of groups) {
    if (g.startsWith("M") || g.startsWith("AM")) {
      result.push(g);
    }
  }

  if (sideless.includes("ST")) {
    result.push("ST");
  }

  return result;
}

export function formatPosition(pos: string): string {
  return pos.replace("_", "");
}

export function formatPositionsString(str: string): string {
  if (!str) {
    return str;
  }
  return str
    .split(", ")
    .map((t) => t.trim())
    .map(formatPosition)
    .join(", ");
}

export function formatPositions(positions: string[]): string {
  if (positions.length === 0) {
    return "";
  }
  const { roleSides, sideless } = buildRoleSides(positions);
  const groups = buildGroups(roleSides);
  const result = assembleOutput(groups, sideless);
  return result.join(", ");
}
