import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    environment: "jsdom",
    globals: true,
    // The first render of the whole page takes longer than the usual 5 seconds on a busy computer.
    testTimeout: 20_000,
    setupFiles: ["./tests/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    coverage: {
      provider: "v8",
      include: ["src/lib/**", "src/components/**", "src/scene/{quality,scene-status}.ts"],
      // React Bits is vendored. The rest only draws on a graphics card or canvas, which jsdom lacks: tests/e2e covers it.
      exclude: [
        "**/*.test.*",
        "src/components/react-bits/**",
        "src/components/**/*-{shader,painter}.ts",
        "src/components/crossing/{CurtainScene.tsx,curtain-material.ts}",
        "src/components/bag/silk-{paint,weave}.ts",
        "src/components/galleries/{*Scene.tsx,SceneCanvas.tsx,photo.ts,ribbon-cloth.ts}",
        "src/components/maker/WarpPicture.tsx",
        "src/components/try-on/{DressRoom.tsx,dress-material.ts}",
      ],
      thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
    },
  },
});
