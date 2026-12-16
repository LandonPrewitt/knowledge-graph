#!/usr/bin/env node
// Adds animated icon components to src/components/icons/, one file per icon.
//
//   node scripts/add-icon.mjs refresh-cw copy        # Lucide Animated icons (the default library)
//   node scripts/add-icon.mjs --ua trash2 trash       # UseAnimations fallback: <useanimations name> <file name>
//   add --force to overwrite a file that already exists
//
// Lucide Animated icons are downloaded from the site's shadcn registry
// (https://lucide-animated.com/r/<name>.json) and adapted to this project:
// the `@/lib/utils` import becomes ../../lib/cn, the wrapper <div> becomes a
// <span> (valid inside <button>), the handle/props types become the shared
// AnimatedIconHandle/AnimatedIconProps from ./types, and the component is
// renamed to PascalCase(file name) + "Icon" (refresh-cw -> RefreshCwIcon).
//
// UseAnimations icons (https://useanimations.com) come from the
// react-useanimations package; the generated wrapper exposes the same
// startAnimation/stopAnimation handle so IconButton can drive either kind.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "src", "components", "icons");
mkdirSync(outDir, { recursive: true });

const args = process.argv.slice(2);
const force = args.includes("--force");
const rest = args.filter((a) => a !== "--force");

const pascal = (name) =>
  name
    .split(/[-_]/)
    .filter(Boolean)
    .map((p) => p[0].toUpperCase() + p.slice(1))
    .join("");

function write(file, source) {
  const path = join(outDir, file + ".tsx");
  if (existsSync(path) && !force) {
    console.log(`skip  ${file}.tsx (exists; pass --force to overwrite)`);
    return;
  }
  writeFileSync(path, source);
  console.log(`wrote src/components/icons/${file}.tsx  ->  ${pascal(file)}Icon`);
}

function fail(name, why) {
  console.error(`FAIL  ${name}: ${why}`);
  process.exitCode = 1;
}

async function addLucide(name) {
  const url = `https://lucide-animated.com/r/${name}.json`;
  const res = await fetch(url);
  if (!res.ok) return fail(name, `${url} returned ${res.status}`);
  const item = await res.json();
  const file = item.files?.find((f) => f.path.endsWith(".tsx")) ?? item.files?.[0];
  if (!file?.content) return fail(name, "registry item has no file content");
  let src = file.content.replace(/\r\n/g, "\n");

  src = src.replace(/^["']use client["'];?\n+/, "");
  src = src.replace(
    /import \{ cn \} from ["']@\/lib\/utils["'];/,
    'import { cn } from "../../lib/cn";',
  );

  const handle = src.match(
    /export interface (\w+) \{\s*startAnimation: \(\) => void;\s*stopAnimation: \(\) => void;\s*\}\n+/,
  );
  if (!handle) return fail(name, "could not find the startAnimation/stopAnimation handle interface");
  src = src.replace(handle[0], "");
  src = src.replace(new RegExp(`\\b${handle[1]}\\b`, "g"), "AnimatedIconHandle");

  const props = src.match(
    /interface (\w+) extends HTMLAttributes<HTMLDivElement> \{\s*size\?: number;\s*\}\n+/,
  );
  if (props) {
    src = src.replace(props[0], "");
    src = src.replace(new RegExp(`\\b${props[1]}\\b`, "g"), "AnimatedIconProps");
  }

  src = src.replace(/HTMLDivElement/g, "HTMLSpanElement");
  src = src.replace(/<div\b/g, "<span").replace(/<\/div>/g, "</span>");
  src = src.replace(/cn\(className\)/g, 'cn("inline-flex shrink-0", className)');
  if (!/\bHTMLAttributes\b/.test(src.replace(/import type \{ HTMLAttributes \} from "react";\n/, ""))) {
    src = src.replace(/import type \{ HTMLAttributes \} from "react";\n/, "");
  }

  const comp = src.match(/const (\w+) = forwardRef/);
  if (!comp) return fail(name, "could not find the forwardRef component");
  const exportName = pascal(name) + "Icon";
  src = src.replace(new RegExp(`\\b${comp[1]}\\b`, "g"), exportName);

  // Shared types go right after the last import.
  const imports = [...src.matchAll(/^import [^;]+;\n/gm)];
  const at = imports.length ? imports.at(-1).index + imports.at(-1)[0].length : 0;
  const typeImport = props
    ? 'import type { AnimatedIconHandle, AnimatedIconProps } from "./types";\n'
    : 'import type { AnimatedIconHandle } from "./types";\n';
  src = src.slice(0, at) + typeImport + src.slice(at);

  const header =
    `// Lucide Animated "${name}" (https://lucide-animated.com/icons/${name}).\n` +
    `// Imported with: node scripts/add-icon.mjs ${name}\n`;
  write(name, header + src);
}

function addUseAnimations(uaName, file) {
  if (!file) return fail(uaName, "--ua needs <useanimations name> <file name>, e.g. --ua trash2 trash");
  if (!existsSync(join(root, "node_modules", "react-useanimations", "lib", uaName + ".mjs"))) {
    return fail(uaName, `react-useanimations has no lib/${uaName}`);
  }
  const exportName = pascal(file) + "Icon";
  const src = `// UseAnimations "${uaName}" (https://useanimations.com), used because Lucide Animated has no fitting icon.
// Imported with: node scripts/add-icon.mjs --ua ${uaName} ${file}
import type { MouseEvent } from "react";
import { forwardRef, useImperativeHandle, useRef } from "react";
import UseAnimations, { type EventProps } from "react-useanimations";
import animation from "react-useanimations/lib/${uaName}";

import { cn } from "../../lib/cn";
import type { AnimatedIconHandle, AnimatedIconProps } from "./types";

// The player only reads defaultPrevented from the events it is given.
// UseAnimations artwork has more padding than Lucide icons, so it is drawn larger
// and pulled back with a negative margin to keep the same layout box.
const SCALE = 1.3;
const syntheticEvent = { defaultPrevented: false } as unknown as MouseEvent<HTMLElement>;

const ${exportName} = forwardRef<AnimatedIconHandle, AnimatedIconProps>(
  ({ onMouseEnter, onMouseLeave, className, size = 28, ...props }, ref) => {
    const events = useRef<EventProps | null>(null);
    const isControlledRef = useRef(false);

    useImperativeHandle(ref, () => {
      isControlledRef.current = true;
      return {
        startAnimation: () => events.current?.onMouseEnter(syntheticEvent),
        stopAnimation: () => events.current?.onMouseLeave(syntheticEvent),
      };
    });

    return (
      <UseAnimations
        animation={animation}
        interaction="hover"
        size={Math.round(size * SCALE)}
        className={cn("inline-flex shrink-0", className)}
        {...props}
        style={{ margin: (size - Math.round(size * SCALE)) / 2, ...props.style }}
        render={(eventProps, animationProps) => {
          events.current = eventProps;
          return (
            <span
              {...animationProps}
              {...eventProps}
              onMouseEnter={(e) => {
                onMouseEnter?.(e);
                if (!isControlledRef.current) eventProps.onMouseEnter(e);
              }}
              onMouseLeave={(e) => {
                onMouseLeave?.(e);
                if (!isControlledRef.current) eventProps.onMouseLeave(e);
              }}
            />
          );
        }}
      />
    );
  }
);

${exportName}.displayName = "${exportName}";

export { ${exportName} };
`;
  write(file, src);
}

if (!rest.length) {
  console.log("usage: node scripts/add-icon.mjs <lucide-animated-name>... | --ua <useanimations-name> <file-name>");
} else if (rest[0] === "--ua") {
  addUseAnimations(rest[1], rest[2]);
} else {
  for (const name of rest) await addLucide(name);
}
