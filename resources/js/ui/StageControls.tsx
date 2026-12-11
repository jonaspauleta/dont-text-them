import { preferences, useCalm, useDeviceCalm, useMuted } from '../chaos/preferences.ts';

/** The two switches that are always on the stage: sound off, and CALM, which turns the shakes, spins and bursts into fades. */
export function StageControls() {
    const calm = useCalm();
    const muted = useMuted();
    // A device that asks for reduced motion has already chosen: CALM shows as on and is not the visitor's to turn off.
    const asked = useDeviceCalm();

    return (
        <div className="absolute bottom-8 left-2 z-10 flex gap-2">
            <Switch label="Mute" on={muted} onToggle={() => preferences.setMuted(!muted)} />
            <Switch label="Calm" on={calm} disabled={asked} onToggle={() => preferences.setCalm(!calm)} />
        </div>
    );
}

interface SwitchProps {
    label: string;
    on: boolean;
    disabled?: boolean;
    onToggle: () => void;
}

function Switch({ label, on, disabled = false, onToggle }: SwitchProps) {
    return (
        <button
            type="button"
            aria-pressed={on}
            disabled={disabled}
            className="min-h-11 min-w-14 border-2 border-paper/70 bg-ink/90 px-2 text-[0.6875rem] font-bold tracking-wider text-paper uppercase aria-pressed:border-gold aria-pressed:bg-gold aria-pressed:text-ink"
            onClick={onToggle}
        >
            {label}
        </button>
    );
}
