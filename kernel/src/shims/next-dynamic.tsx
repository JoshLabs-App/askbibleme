import { lazy, Suspense, type ComponentType, type ReactNode } from "react";

type DynamicOptions = {
  ssr?: boolean;
  loading?: () => ReactNode;
};

export default function dynamic<P extends object = Record<string, unknown>>(
  loader: () => Promise<ComponentType<P> | { default: ComponentType<P> }>,
  options?: DynamicOptions,
): ComponentType<P> {
  const LazyComp = lazy(async () => {
    const mod = await loader();
    if (typeof mod === "function") {
      return { default: mod };
    }
    return mod;
  });

  const Fallback = options?.loading;
  return function DynamicWrapper(props: P) {
    return (
      <Suspense fallback={Fallback ? <Fallback /> : null}>
        <LazyComp {...props} />
      </Suspense>
    );
  };
}
