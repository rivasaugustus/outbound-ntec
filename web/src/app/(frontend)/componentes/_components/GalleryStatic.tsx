import { CalendarClock, Link2, Reply, Send, SquareCheck, Users, CircleAlert, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  ApproachStatusBadge, AtStatusBadge, Badge, Banner, CadenceLegend, CadenceTrack, Card, ChannelBadge, DashBar,
  EmptyState, ErrorState, FlagBadge, GoalMeter, Avatar, KpiCard, KpiStrip, LoadingState, Panel, PersonaBadge,
  Signal, Stat, Timeline,
} from "@/components/app/ui";

const steps = (states: ("sent" | "next" | "late" | "skip" | "pending")[]) =>
  ["LinkedIn 1", "WhatsApp 1", "LinkedIn 2", "WhatsApp 2", "LinkedIn 3"].map((name, i) => ({ name, state: states[i] ?? "pending" }));

export function GalleryStatic() {
  return (
    <>
      <Panel title="Botões" description="primary, light, secondary, outline, ghost, danger, danger-ghost, wa, done; sm / default / lg">
        <div className="flex flex-wrap items-center gap-2">
          <Button>Salvar</Button><Button variant="light">Criar ciclo</Button><Button variant="secondary">Cancelar</Button>
          <Button variant="outline">Copiar S08</Button><Button variant="ghost">Papéis</Button><Button variant="destructive">Encerrar</Button>
          <Button variant="danger-ghost">Descartar</Button><Button variant="wa"><Send />Abrir WhatsApp</Button><Button variant="done">Enviado</Button>
          <Button size="sm">Pequeno</Button><Button size="lg">Grande</Button><Button disabled>Desativado</Button>
        </div>
      </Panel>

      <Panel title="Badges">
        <div className="flex flex-wrap gap-2">
          <ChannelBadge channel="LINKEDIN" label="LinkedIn 1" /><ChannelBadge channel="WHATSAPP" label="WhatsApp 1" /><ChannelBadge channel="CALL" />
          <ApproachStatusBadge status="WAITING" /><ApproachStatusBadge status="IN_CADENCE" /><ApproachStatusBadge status="CONVERSATION" />
          <ApproachStatusBadge status="AT_BOOKED" /><ApproachStatusBadge status="DONE" /><ApproachStatusBadge status="DISCARDED" />
          <AtStatusBadge status="SCHEDULED" /><AtStatusBadge status="DONE" /><AtStatusBadge status="NO_SHOW" /><AtStatusBadge status="CANCELED" />
          <PersonaBadge name="Owner da Operação" /><PersonaBadge name="C-Level" confirmed={false} /><FlagBadge>sem cargo</FlagBadge>
          <Badge tone="light">atual</Badge><Badge tone="outline">Inativa</Badge>
        </div>
      </Panel>

      <div className="grid gap-4 md:grid-cols-2">
        <Panel title="Cadência">
          <div className="flex flex-col gap-3">
            <CadenceTrack steps={steps(["sent", "sent", "next"])} />
            <CadenceTrack steps={steps(["sent", "late"])} />
            <CadenceTrack steps={steps(["sent", "skip", "sent", "next"])} round={2} />
            <CadenceTrack steps={steps(["sent", "sent", "sent", "sent", "sent"])} large />
            <CadenceLegend />
          </div>
        </Panel>
        <Panel title="Metas">
          <div className="flex flex-col gap-3">
            <GoalMeter value={8} goal={10} tone="auto" /><GoalMeter value={5} goal={10} tone="auto" /><GoalMeter value={12} goal={10} tone="auto" />
            <DashBar value={8} total={10} />
            <div className="flex gap-4"><Signal kind="ok" /><Signal kind="near" /><Signal kind="low" /></div>
          </div>
        </Panel>
      </div>

      <Panel title="Números" actions={<div className="flex gap-7"><Stat value={51} label="empresas na semana" emphasis="lead" /><Stat value={3} label="atrasados" emphasis="alert" /></div>}>
        <div className="flex flex-col gap-3">
          <div className="grid gap-3 md:grid-cols-3">
            <KpiCard label="ATs na semana" value={9} foot="meta 12" emphasis="lead" />
            <KpiCard label="Toques atrasados" value={7} foot="em aberto" emphasis="alert" />
            <KpiCard label="Taxa de resposta" value="11,8%" foot="54 de 457" />
          </div>
          <KpiStrip items={[{ label: "Empresas", value: 51 }, { label: "Conexões", value: 112 }, { label: "Toques", value: 457 }, { label: "Respostas", value: 54 }, { label: "Atrasados", value: 7, alert: true }]} />
        </div>
      </Panel>

      <div className="grid gap-4 md:grid-cols-2">
        <Panel title="Linha do tempo">
          <Timeline items={[
            { icon: Link2, tone: "li", title: "Conexão aceita no LinkedIn", note: "importada em S07", date: "18/11" },
            { icon: Send, tone: "wa", title: "WhatsApp 1 enviado", note: "cumprido atrasado (previsto 21/11)", date: "24/11" },
            { icon: CalendarClock, tone: "warn", title: "Retomada agendada", note: "12/01", date: "24/11" },
            { icon: Reply, tone: "ok", title: "Respondeu positivo", date: "25/11" },
            { icon: SquareCheck, title: "Follow-up feito", date: "26/11" },
          ]} />
        </Panel>
        <Panel title="Cards, avisos e pessoas">
          <div className="flex flex-col gap-3">
            <Card><b className="text-heading">Rafael Duarte</b><div className="text-[13px] text-muted-foreground">Rede Bom Preço</div></Card>
            <Card attention><b className="text-heading">Marina Coelho</b><div className="text-[13px] text-muted-foreground">atrasado desde 21/11</div></Card>
            <Banner icon={<CircleAlert />}>1 pessoa entrou mas está sem papel.</Banner>
            <Banner tone="info" icon={<Info />}>Seu acesso ainda não foi liberado.</Banner>
            <div data-testid="avatars" className="flex gap-2"><Avatar memberId="ana" name="Ana Ribeiro" /><Avatar memberId="bruno" name="Bruno Lima" /><Avatar memberId="diego" name="Diego Souza" /><Avatar name="Carla Nunes" size="lg" /></div>
          </div>
        </Panel>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <EmptyState icon={Users} title="Nenhum contato ainda" text="Importe suas conexões do LinkedIn para começar." action={<Button>Importar conexões</Button>} />
        <ErrorState />
        <LoadingState rows={2} />
      </div>
    </>
  );
}
