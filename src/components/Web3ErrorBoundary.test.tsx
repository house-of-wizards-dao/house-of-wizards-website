import { Component, type ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import Web3ErrorBoundary from "./Web3ErrorBoundary";

jest.mock("@/lib/logger", () => ({
  logger: { error: jest.fn() },
}));

type CatcherState = {
  error?: Error;
};

class OuterCatcher extends Component<{ children: ReactNode }, CatcherState> {
  public state: CatcherState = {};

  public static getDerivedStateFromError(error: Error): CatcherState {
    return { error };
  }

  public render(): ReactNode {
    if (this.state.error) {
      return <div>caught-by-outer</div>;
    }
    return this.props.children;
  }
}

const Boom = ({ error }: { error: Error }) => {
  throw error;
};

const notFoundError = Object.assign(new Error("NEXT_HTTP_ERROR_FALLBACK;404"), {
  digest: "NEXT_HTTP_ERROR_FALLBACK;404",
});

beforeEach(() => {
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

it("rethrows Next.js notFound errors instead of showing the Web3 fallback", () => {
  render(
    <OuterCatcher>
      <Web3ErrorBoundary>
        <Boom error={notFoundError} />
      </Web3ErrorBoundary>
    </OuterCatcher>,
  );

  expect(screen.queryByText("Web3 Error")).not.toBeInTheDocument();
  expect(screen.getByText("caught-by-outer")).toBeInTheDocument();
});

it("still shows the Web3 error UI for real Web3 failures", () => {
  render(
    <Web3ErrorBoundary>
      <Boom error={new Error("wallet connection failed")} />
    </Web3ErrorBoundary>,
  );

  expect(screen.getByText("Wallet Connection Error")).toBeInTheDocument();
  expect(
    screen.getByText(
      "There was an issue connecting to your wallet. Please check your wallet extension and try again.",
    ),
  ).toBeInTheDocument();
});
