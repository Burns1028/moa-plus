/** Only Project-owned controls; native sidebar rows keep all native styling. */
export const styles = `
.pm-toggle,.pm-capsules,.pm-readonly,.pm-verification{color:var(--dsw-alias-label-primary);font:inherit;font-size:13px}
.pm-capsule,.pm-readonly button,.pm-parent{font:inherit;color:inherit;border:0;background:transparent;border-radius:6px;padding:5px 7px;cursor:pointer}
.pm-capsule:hover,.pm-readonly button:hover,.pm-parent:hover{background:var(--dsw-alias-interactive-bg-hover)}
.pm-capsule:focus-visible,.pm-mode-button:focus-visible,.pm-parent:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:2px}
.pm-toggle [role=alert],.pm-toggle [role=status]{font-size:11px;margin-left:6px}
.pm-mode-button{display:inline-flex;align-items:center;justify-content:center;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-tertiary);padding:5px 4px;cursor:pointer}
.pm-mode-button[aria-pressed=true],.pm-fixed{color:#526b00}
body[data-ds-dark-theme] .pm-mode-button[aria-pressed=true],body[data-ds-dark-theme] .pm-fixed{color:#cbff45}
.pm-mode-button:disabled{cursor:default;opacity:.65}
.pm-wordmark{display:inline-block;width:44px;height:14px;flex:none;vertical-align:middle}
.pm-wordmark-plus{fill:#76a700}
body[data-ds-dark-theme] .pm-wordmark-plus{fill:#cbff45}
.pm-mode-button[aria-pressed=false] .pm-wordmark-plus{fill:currentColor;opacity:.65}
.pm-parent{padding:0}
[data-slot="conversation.composer.bar"]:has(.pm-parent) [data-slot="conversation.input.permission"]{display:none!important}
.pm-fixed{display:inline-flex;align-items:center;padding:5px 4px}
.pm-capsules{display:flex;flex-wrap:wrap;gap:6px;list-style:none;padding:0;margin:8px 0}
.pm-capsules>li{display:inline-flex;min-width:0;max-width:100%}
.pm-capsule{box-sizing:border-box;display:inline-flex;width:auto;min-width:0;max-width:min(100%,260px);height:28px;gap:6px;align-items:center;text-align:left;border:1px solid var(--dsw-alias-border-l4);border-radius:999px;padding:4px 10px 4px 7px;font-size:12px;line-height:18px}
.pm-capsule-icon{display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;flex:none}
.pm-capsule-running{flex:none;display:block}
.pm-capsule strong{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500}
.pm-worker-icon{display:block;flex:0 0 auto;width:24px;height:24px}
.pm-capsule .pm-worker-icon{width:16px;height:16px}
.pm-verification{display:inline-flex;align-items:center;gap:7px;margin:6px 0 2px;padding:4px 10px;border-radius:999px;border:1px solid var(--dsw-alias-border-l4);font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.pm-verification[data-phase=passed]{color:var(--dsw-alias-label-tertiary)}
.pm-verification[data-phase=rework],.pm-verification[data-phase=halted]{border-color:var(--dsw-alias-state-warning-primary,#c87d1a);color:var(--dsw-alias-state-warning-primary,#c87d1a)}
.pm-verification-details{margin:6px 0 2px;border:1px solid var(--dsw-alias-border-l4);border-radius:10px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);max-width:100%}
.pm-verification-details[data-phase=passed]{color:var(--dsw-alias-label-tertiary)}
.pm-verification-details[data-phase=rework],.pm-verification-details[data-phase=halted]{border-color:var(--dsw-alias-state-warning-primary,#c87d1a);color:var(--dsw-alias-state-warning-primary,#c87d1a)}
.pm-verification-details>summary{display:flex;align-items:center;gap:7px;list-style:none;cursor:pointer;padding:5px 10px;border-radius:10px}
.pm-verification-details>summary::-webkit-details-marker{display:none}
.pm-verification-details>summary:hover{background:var(--dsw-alias-interactive-bg-hover)}
.pm-verification-details[open]>summary .pm-agent-chevron{transform:rotate(90deg)}
.pm-verification-body{padding:8px 12px;border-top:1px solid var(--dsw-alias-border-l4);color:var(--dsw-alias-label-primary);font-size:12px;line-height:1.55}
.pm-verification-body h5{margin:0 0 4px;font-size:11px;font-weight:600;color:var(--dsw-alias-label-secondary)}
.pm-verification-body ul{margin:0 0 8px;padding-left:16px}
.pm-verification-body pre{margin:0;white-space:pre-wrap;font:inherit;color:var(--dsw-alias-label-secondary)}
.pm-verification-dot{display:inline-flex;align-items:center;justify-content:center;width:14px;height:14px;flex:none}
.pm-agent-message{box-sizing:border-box;width:100%;max-width:100%;min-width:0;margin:10px 0;border:1px solid var(--dsw-alias-border-l4);border-radius:10px;color:var(--dsw-alias-label-primary);font:inherit;text-align:left;overflow-wrap:anywhere}
.pm-agent-message>summary{list-style:none;cursor:pointer;padding:10px 12px;border-radius:10px}.pm-agent-message>summary::-webkit-details-marker{display:none}.pm-agent-message>summary:hover{background:var(--dsw-alias-interactive-bg-hover)}.pm-agent-message>summary:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:2px}
.pm-agent-message[data-settled]>summary{padding:8px 12px}
.pm-user-update{margin:6px 0;color:var(--dsw-alias-label-primary);font:inherit;white-space:pre-wrap;overflow-wrap:anywhere}
.pm-update-receipt{padding:0;border:0;background:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px}
button.pm-update-receipt{cursor:pointer}button.pm-update-receipt:hover{text-decoration:underline}
.pm-agent-heading{display:flex;align-items:center;gap:7px;min-width:0;font-size:12px;line-height:20px}.pm-agent-heading>.pm-worker-icon{width:16px;height:16px}.pm-agent-sender{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500}.pm-agent-kind{flex:none;color:var(--dsw-alias-label-tertiary);font-size:11px}.pm-agent-chevron{width:14px;height:14px;margin-left:auto;flex:none;fill:none;stroke:var(--dsw-alias-label-tertiary);stroke-width:1.5;transition:transform .15s}.pm-agent-message[open]>summary .pm-agent-chevron{transform:rotate(90deg)}
.pm-agent-preview{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;margin:4px 21px 0 23px;color:var(--dsw-alias-label-secondary);font-size:13px;line-height:1.6}
.pm-agent-body{min-width:0;padding:12px;border-top:1px solid var(--dsw-alias-border-l4);font-size:13px;line-height:1.65}.pm-agent-body>*:first-child{margin-top:0}.pm-agent-body>*:last-child{margin-bottom:0}.pm-agent-reasoning{margin:0 0 10px;color:var(--dsw-alias-label-secondary)}.pm-agent-reasoning>summary{cursor:pointer;font-size:12px}.pm-agent-reasoning[open]>summary{margin-bottom:8px}
.pm-agent-empty{color:var(--dsw-alias-label-tertiary)}
.pm-first-guide{
  --pm-guide-accent:#526b00;--pm-guide-bg:#f7f9ef;--pm-guide-edge:#dce4c8;
  position:relative;display:flex;align-items:center;flex-wrap:wrap;gap:6px 10px;
  width:max-content;max-width:calc(100% - 32px);box-sizing:border-box;
  margin:4px 16px 12px;padding:8px 10px 8px 13px;border:1px solid var(--pm-guide-edge);
  border-radius:13px;background:var(--pm-guide-bg);color:var(--dsw-alias-label-primary);
  font:inherit;font-size:13px;line-height:20px;animation:pm-guide-in .24s ease-out both
}
body[data-ds-dark-theme] .pm-first-guide{--pm-guide-accent:#cbff45;--pm-guide-bg:#23291b;--pm-guide-edge:#47562f}
.pm-guide-line{position:relative;min-width:0;overflow-wrap:anywhere}
.pm-guide-readable{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.pm-guide-measure{visibility:hidden}
.pm-guide-typed{position:absolute;inset:0}
.pm-guide-caret{display:inline-block;width:1px;height:1em;vertical-align:-2px;margin-inline-start:1px;background:var(--pm-guide-accent)}
.pm-guide-actions{display:flex;align-items:center;gap:3px}
.pm-guide-by-toggle{position:fixed;z-index:100;margin:0;max-width:min(300px,calc(100vw - 24px));flex-wrap:nowrap;padding:6px 6px 6px 12px;gap:6px}
.pm-guide-description{min-width:0;position:relative}
.pm-guide-description>.pm-guide-line{display:block}
.pm-guide-by-toggle>button{flex:none}
.pm-mode-button[aria-describedby]:enabled{
  outline:1px solid #526b00;outline-offset:3px
}
body[data-ds-dark-theme] .pm-mode-button[aria-describedby]:enabled{outline-color:#cbff45}
@keyframes pm-guide-in{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:translateY(0)}}
@media(prefers-reduced-motion:reduce){.pm-first-guide{animation:none}}
`;
