import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// 테스트마다 화면을 비운다(전역 모드를 쓰지 않아서 직접 등록)
afterEach(() => cleanup());
