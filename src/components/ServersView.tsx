import { ArrowRight } from 'lucide-react';
import { ServerCode, ServerConfigRecord } from '../types/store';
import { GAME_CATALOG, SERVER_LIST } from '../data/catalog';

interface ServersViewProps {
  selectedServer: ServerCode;
  serverConfigs?: Partial<Record<ServerCode, ServerConfigRecord>>;
  onSelectServerAndBrowse: (code: ServerCode) => void;
}

export function ServersView({
  selectedServer,
  serverConfigs,
  onSelectServerAndBrowse,
}: ServersViewProps) {
  return (
    <section className="max-w-[1200px] mx-auto px-5 sm:px-6 py-12">
      <div className="max-w-2xl mb-10">
        <h1 className="text-3xl sm:text-4xl font-bold text-white tracking-tight mb-3">
          Supported Server Regions
        </h1>
        <p className="text-sm sm:text-base text-[#94A3B8] leading-relaxed">
          KhelPay routes UID direct top-ups across Bangladesh and seven international regions with transparent BDT and USD pricing.
        </p>
      </div>

      <div className="bg-[#13161E] border border-[#242938] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#202532] text-xs text-[#94A3B8]">
              <tr>
                <th className="py-4 px-5 font-medium">Server</th>
                <th className="py-4 px-5 font-medium">Status</th>
                <th className="py-4 px-5 font-medium">Supported Games</th>
                <th className="py-4 px-5 font-medium">Delivery ETA</th>
                <th className="py-4 px-5 font-medium text-right">Catalog</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#202532]">
              {SERVER_LIST.map((srv) => {
                const gamesForServer = GAME_CATALOG.filter((g) => g.servers.includes(srv.code));
                const cfg = serverConfigs?.[srv.code];
                const enabled = cfg ? cfg.enabled : true;
                const eta = cfg ? cfg.deliveryEta : srv.deliveryEta;
                const isSelected = selectedServer === srv.code;
                return (
                  <tr
                    key={srv.code}
                    className={`transition-colors ${
                      isSelected ? 'bg-[#EA580C]/8' : 'hover:bg-[#171B25]'
                    }`}
                  >
                    <td className="py-4 px-5 whitespace-nowrap">
                      <div className="font-semibold text-white">{srv.name}</div>
                      <div className="text-xs text-[#94A3B8] mt-0.5 max-w-xs truncate">
                        {srv.note}
                      </div>
                    </td>
                    <td
                      className={`py-4 px-5 text-xs font-medium whitespace-nowrap ${
                        enabled ? 'text-[#86EFAC]' : 'text-[#FCA5A5]'
                      }`}
                    >
                      {enabled ? 'Active' : 'Paused'}
                    </td>
                    <td className="py-4 px-5 text-[#CBD5E1]">
                      {gamesForServer.map((g) => g.name).join(' · ')}
                    </td>
                    <td className="py-4 px-5 font-mono text-white tabular-nums whitespace-nowrap">
                      {eta}
                    </td>
                    <td className="py-4 px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={!enabled}
                        onClick={() => onSelectServerAndBrowse(srv.code)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#FB923C] hover:text-white disabled:text-[#64748B] transition-colors min-h-[36px]"
                      >
                        <span>{!enabled ? 'Paused' : isSelected ? 'Active' : 'Shop region'}</span>
                        {enabled && <ArrowRight className="w-3.5 h-3.5" />}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
