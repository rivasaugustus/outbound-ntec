'use client';

import { Panel } from "@/components/app/ui";
import { AppProvider, type AppContextValue } from "@/components/app/shell/AppContext";
import { UserMenu } from "@/components/app/shell/UserMenu";

// Account menu inside a box that clips like the rail (overflow hidden), to check the panel escapes it.
const value: AppContextValue = {
  me: { name: "Gabriel Lima", email: "gabriel.lima@polijunior.com.br", image: null, roles: ["LO", "CN"], isAdmin: false, gender: "MASCULINO" },
  nav: [],
  period: { cycle: { code: "26.2", kind: "CYCLE", status: "ACTIVE" }, week: null },
};

export function GalleryUserMenu() {
  return (
    <Panel title="Menu da conta" description="Clique na foto: o menu abre ao lado, fora da barra.">
      <AppProvider value={value}>
        <div data-testid="user-menu-rail" className="flex h-40 w-[76px] flex-col items-center justify-end overflow-y-auto overflow-x-hidden rounded-card bg-raised py-4">
          <UserMenu expanded={false} />
        </div>
      </AppProvider>
    </Panel>
  );
}
