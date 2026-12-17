'use client';

import { useState } from 'react';
import { Check, Keyboard, Loader2, Palette, SlidersHorizontal, Sparkles, Timer, UserPlus, type LucideIcon } from 'lucide-react';
import { useGlobalSettings, type GlobalSettingsView } from '@/components/GlobalSettingsProvider';
import { EmailDomainsField } from '@/components/EmailDomainsField';
import { FormSkeleton } from '@/components/ViewSkeletons';
import { Badge } from '@/components/ui/badge';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Kbd, KbdGroup } from '@/components/ui/kbd';
import { Switch } from '@/components/ui/switch';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
} from '@/components/ui/sidebar';
import { usePlatformModifier } from '@/hooks/usePlatformModifier';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';

type SectionId = 'general' | 'appearance' | 'sign-up' | 'board-defaults' | 'wrapped' | 'shortcuts';

const SECTION_GROUPS: { label: string; items: { id: SectionId; label: string; icon: LucideIcon }[] }[] = [
  {
    label: 'App',
    items: [
      { id: 'general', label: 'General', icon: SlidersHorizontal },
      { id: 'appearance', label: 'Appearance', icon: Palette },
      { id: 'sign-up', label: 'Sign-up', icon: UserPlus },
    ],
  },
  {
    label: 'Boards',
    items: [
      { id: 'board-defaults', label: 'Board defaults', icon: Timer },
      { id: 'wrapped', label: 'Wrapped', icon: Sparkles },
    ],
  },
  { label: 'Help', items: [{ id: 'shortcuts', label: 'Shortcuts', icon: Keyboard }] },
];

const ALL_SECTIONS = SECTION_GROUPS.flatMap((group) => group.items);

/** Brand color presets. Data values, not styling, so literal hex is intended here. */
const BRAND_COLOR_PRESETS = [
  { name: 'Coffee', value: '#6f4e37' },
  { name: 'Espresso', value: '#35281c' },
  { name: 'Caramel', value: '#9a5b1e' },
  { name: 'Lean Coffee blue', value: '#005596' },
  { name: 'Blue', value: '#2563eb' },
  { name: 'Teal', value: '#0f766e' },
  { name: 'Green', value: '#15803d' },
  { name: 'Orange', value: '#c2410c' },
  { name: 'Rose', value: '#be123c' },
  { name: 'Ink', value: '#111827' },
];

const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

type SettingsErrors = Partial<Record<keyof GlobalSettingsView, string>>;

const validateSettings = (draft: GlobalSettingsView): SettingsErrors => {
  const errors: SettingsErrors = {};
  const isWithin = (value: number, min: number, max: number) =>
    Number.isInteger(value) && value >= min && value <= max;

  if (!draft.appName.trim() || draft.appName.trim().length > 40) {
    errors.appName = 'Use 1 to 40 characters.';
  }
  if (!HEX_COLOR_PATTERN.test(draft.brandColor)) {
    errors.brandColor = 'Use a hex color like #6f4e37.';
  }
  if (!isWithin(draft.defaultVotesPerUser, 1, 10)) {
    errors.defaultVotesPerUser = 'Choose between 1 and 10 votes.';
  }
  if (!isWithin(draft.minDiscussionMinutes, 1, 59)) {
    errors.minDiscussionMinutes = 'Choose between 1 and 59 minutes.';
  }
  if (!isWithin(draft.maxDiscussionMinutes, 2, 60)) {
    errors.maxDiscussionMinutes = 'Choose between 2 and 60 minutes.';
  } else if (draft.minDiscussionMinutes >= draft.maxDiscussionMinutes) {
    errors.maxDiscussionMinutes = 'Must be greater than the minimum.';
  }
  if (
    !Number.isInteger(draft.defaultDiscussionMinutes) ||
    draft.defaultDiscussionMinutes < draft.minDiscussionMinutes ||
    draft.defaultDiscussionMinutes > draft.maxDiscussionMinutes
  ) {
    errors.defaultDiscussionMinutes = 'Must be between the minimum and the maximum.';
  }
  if (!isWithin(draft.wrappedSlideSeconds, 3, 20)) {
    errors.wrappedSlideSeconds = 'Choose between 3 and 20 seconds.';
  }
  return errors;
};

/** WCAG relative luminance contrast of a hex color against white. */
const contrastWithWhite = (hex: string) => {
  const channels = [1, 3, 5].map((start) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  return 1.05 / (luminance + 0.05);
};

interface SettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SettingsDialog({ open, onOpenChange }: SettingsDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-hidden p-0 md:max-h-[600px] md:max-w-[760px] lg:max-w-[880px]">
        <DialogTitle className="sr-only">Settings</DialogTitle>
        <DialogDescription className="sr-only">App-wide settings for admins.</DialogDescription>
        {open && <SettingsBody />}
      </DialogContent>
    </Dialog>
  );
}

function SettingsBody() {
  const { settings, isLoading, saveSettings } = useGlobalSettings();
  const [activeSection, setActiveSection] = useState<SectionId>('general');
  const [draft, setDraft] = useState<GlobalSettingsView | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const currentDraft = draft ?? settings;
  const errors = validateSettings(currentDraft);
  const hasErrors = Object.keys(errors).length > 0;
  const isDirty = JSON.stringify(currentDraft) !== JSON.stringify(settings);
  const activeLabel = ALL_SECTIONS.find((section) => section.id === activeSection)?.label;

  const updateDraft = <Key extends keyof GlobalSettingsView>(key: Key, value: GlobalSettingsView[Key]) => {
    setDraft({ ...currentDraft, [key]: value });
  };

  const handleSave = async () => {
    if (hasErrors || !isDirty) return;
    setIsSaving(true);
    try {
      const saved = await saveSettings(currentDraft);
      setDraft(saved);
      toast.success('Settings saved');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save settings');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <SidebarProvider className="min-h-0 items-start">
      <Sidebar collapsible="none" className="hidden h-full border-r md:flex">
        <SidebarContent>
          {SECTION_GROUPS.map((group) => (
            <SidebarGroup key={group.label}>
              <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {group.items.map(({ id, label, icon: Icon }) => (
                    <SidebarMenuItem key={id}>
                      <SidebarMenuButton isActive={activeSection === id} onClick={() => setActiveSection(id)}>
                        <Icon />
                        <span>{label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </SidebarContent>
      </Sidebar>

      <main className="flex h-[min(600px,85svh)] flex-1 flex-col overflow-hidden">
        <header className="flex h-16 shrink-0 items-center gap-2 border-b px-6">
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem className="hidden md:block">Settings</BreadcrumbItem>
              <BreadcrumbSeparator className="hidden md:block" />
              <BreadcrumbItem>
                <BreadcrumbPage>{activeLabel}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </header>

        <nav aria-label="Settings sections" className="flex gap-1 overflow-x-auto border-b px-4 py-2 md:hidden">
          {ALL_SECTIONS.map(({ id, label }) => (
            <Button
              key={id}
              size="sm"
              variant={activeSection === id ? 'secondary' : 'ghost'}
              onClick={() => setActiveSection(id)}
            >
              {label}
            </Button>
          ))}
        </nav>

        <div className="flex-1 overflow-y-auto p-6">
          {isLoading ? (
            <FormSkeleton />
          ) : (
            <>
              {activeSection === 'general' && (
                <GeneralSection draft={currentDraft} errors={errors} onChange={updateDraft} />
              )}
              {activeSection === 'appearance' && (
                <AppearanceSection draft={currentDraft} errors={errors} onChange={updateDraft} />
              )}
              {activeSection === 'sign-up' && (
                <SignUpSection draft={currentDraft} errors={errors} onChange={updateDraft} />
              )}
              {activeSection === 'board-defaults' && (
                <BoardDefaultsSection draft={currentDraft} errors={errors} onChange={updateDraft} />
              )}
              {activeSection === 'wrapped' && (
                <WrappedSection draft={currentDraft} errors={errors} onChange={updateDraft} />
              )}
              {activeSection === 'shortcuts' && <ShortcutsSection />}
            </>
          )}
        </div>

        {activeSection !== 'shortcuts' && (
          <footer className="flex shrink-0 items-center justify-end gap-2 border-t px-6 py-4">
            {isDirty && (
              <Button variant="ghost" onClick={() => setDraft(settings)} disabled={isSaving}>
                Discard
              </Button>
            )}
            <Button onClick={handleSave} disabled={!isDirty || hasErrors || isSaving}>
              {isSaving && <Loader2 className="animate-spin" />}
              Save changes
            </Button>
          </footer>
        )}
      </main>
    </SidebarProvider>
  );
}

interface SectionProps {
  draft: GlobalSettingsView;
  errors: SettingsErrors;
  onChange: <Key extends keyof GlobalSettingsView>(key: Key, value: GlobalSettingsView[Key]) => void;
}

function GeneralSection({ draft, errors, onChange }: SectionProps) {
  return (
    <FieldGroup>
      <Field data-invalid={Boolean(errors.appName) || undefined}>
        <FieldLabel htmlFor="settings-app-name">App name</FieldLabel>
        <Input
          id="settings-app-name"
          value={draft.appName}
          maxLength={40}
          onChange={(e) => onChange('appName', e.target.value)}
          aria-invalid={Boolean(errors.appName)}
        />
        <FieldDescription>Shown in the sidebar and the browser tab.</FieldDescription>
        {errors.appName && <FieldError>{errors.appName}</FieldError>}
      </Field>
    </FieldGroup>
  );
}

function AppearanceSection({ draft, errors, onChange }: SectionProps) {
  const isValidColor = HEX_COLOR_PATTERN.test(draft.brandColor);
  const hasLowContrast = isValidColor && contrastWithWhite(draft.brandColor) < 4.5;

  return (
    <FieldGroup>
      <Field data-invalid={Boolean(errors.brandColor) || undefined}>
        <FieldLabel htmlFor="settings-brand-color">Brand color</FieldLabel>
        <div className="flex flex-wrap items-center gap-3">
          <label className="border-input focus-within:ring-ring/50 relative flex h-9 w-14 cursor-pointer items-center justify-center rounded-md border shadow-xs focus-within:ring-[3px]">
            <span className="sr-only">Pick a color</span>
            <span
              aria-hidden="true"
              className="size-6 rounded-sm"
              style={{ backgroundColor: isValidColor ? draft.brandColor : 'transparent' }}
            />
            <input
              type="color"
              value={isValidColor ? draft.brandColor : '#6f4e37'}
              onChange={(e) => onChange('brandColor', e.target.value)}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
          </label>
          <Input
            id="settings-brand-color"
            value={draft.brandColor}
            onChange={(e) => onChange('brandColor', e.target.value.trim())}
            className="w-32 font-mono"
            maxLength={7}
            aria-invalid={Boolean(errors.brandColor)}
          />
          <fieldset className="flex flex-wrap items-center gap-2">
            <legend className="sr-only">Color presets</legend>
            {BRAND_COLOR_PRESETS.map((preset) => {
              const isSelected = draft.brandColor.toLowerCase() === preset.value;
              return (
                <label
                  key={preset.value}
                  title={preset.name}
                  className={cn(
                    'has-focus-visible:ring-ring/50 flex size-8 cursor-pointer items-center justify-center rounded-full ring-offset-2 ring-offset-background transition has-focus-visible:ring-[3px]',
                    isSelected && 'ring-foreground ring-2',
                  )}
                  style={{ backgroundColor: preset.value }}
                >
                  <input
                    type="radio"
                    name="brand-color-preset"
                    value={preset.value}
                    checked={isSelected}
                    onChange={() => onChange('brandColor', preset.value)}
                    aria-label={preset.name}
                    className="sr-only"
                  />
                  {isSelected && <Check className="size-4 text-white" />}
                </label>
              );
            })}
          </fieldset>
        </div>
        <FieldDescription>Colors buttons, links, badges and accents across the app.</FieldDescription>
        {errors.brandColor && <FieldError>{errors.brandColor}</FieldError>}
        {hasLowContrast && (
          <FieldDescription className="text-destructive">
            White text on this color may be hard to read. Pick a darker shade.
          </FieldDescription>
        )}
      </Field>

      <div
        className="flex flex-wrap items-center gap-4 rounded-lg border p-4"
        style={isValidColor ? ({ '--primary-blue': draft.brandColor } as React.CSSProperties) : undefined}
      >
        <span className="text-muted-foreground text-sm">Preview</span>
        <Button type="button" tabIndex={-1}>
          Primary button
        </Button>
        <span className="text-primary text-sm font-medium underline underline-offset-4">Link</span>
        <Badge className="bg-primary-blue-light text-primary">Brand badge</Badge>
      </div>
    </FieldGroup>
  );
}

function NumberField({
  id,
  label,
  description,
  value,
  min,
  max,
  error,
  onChange,
}: {
  id: string;
  label: string;
  description: string;
  value: number;
  min: number;
  max: number;
  error?: string;
  onChange: (value: number) => void;
}) {
  return (
    <Field data-invalid={Boolean(error) || undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={Number.isNaN(value) ? '' : value}
        onChange={(e) => onChange(e.target.valueAsNumber)}
        className="w-32"
        aria-invalid={Boolean(error)}
      />
      <FieldDescription>{description}</FieldDescription>
      {error && <FieldError>{error}</FieldError>}
    </Field>
  );
}

function BoardDefaultsSection({ draft, errors, onChange }: SectionProps) {
  return (
    <FieldGroup>
      <p className="text-muted-foreground text-sm">
        New boards start with these values. Each board can still change its own voting and timing.
      </p>
      <NumberField
        id="settings-default-votes"
        label="Votes per user"
        description="How many votes each participant gets on a new board."
        value={draft.defaultVotesPerUser}
        min={1}
        max={10}
        error={errors.defaultVotesPerUser}
        onChange={(value) => onChange('defaultVotesPerUser', value)}
      />
      <NumberField
        id="settings-default-minutes"
        label="Default discussion time (minutes)"
        description="The timer value a new board starts with."
        value={draft.defaultDiscussionMinutes}
        min={1}
        max={60}
        error={errors.defaultDiscussionMinutes}
        onChange={(value) => onChange('defaultDiscussionMinutes', value)}
      />
      <div className="grid gap-6 sm:grid-cols-2">
        <NumberField
          id="settings-min-minutes"
          label="Minimum (minutes)"
          description="Lowest value the board timer allows."
          value={draft.minDiscussionMinutes}
          min={1}
          max={59}
          error={errors.minDiscussionMinutes}
          onChange={(value) => onChange('minDiscussionMinutes', value)}
        />
        <NumberField
          id="settings-max-minutes"
          label="Maximum (minutes)"
          description="Highest value the board timer allows."
          value={draft.maxDiscussionMinutes}
          min={2}
          max={60}
          error={errors.maxDiscussionMinutes}
          onChange={(value) => onChange('maxDiscussionMinutes', value)}
        />
      </div>
    </FieldGroup>
  );
}

function WrappedSection({ draft, errors, onChange }: SectionProps) {
  return (
    <FieldGroup>
      <p className="text-muted-foreground text-sm">
        How the Wrapped story plays for everyone. People can still pause, skip or mute it while watching.
      </p>
      <NumberField
        id="settings-wrapped-seconds"
        label="Seconds per slide"
        description="How long each slide stays on screen before moving on. Exported videos use the same pace."
        value={draft.wrappedSlideSeconds}
        min={3}
        max={20}
        error={errors.wrappedSlideSeconds}
        onChange={(value) => onChange('wrappedSlideSeconds', value)}
      />
      <Field orientation="horizontal" className="items-start justify-between gap-6 rounded-lg border p-4">
        <div className="flex flex-col gap-1">
          <FieldLabel htmlFor="settings-wrapped-music">Play music</FieldLabel>
          <FieldDescription>A soft, generated soundtrack that starts with the story and goes into videos.</FieldDescription>
        </div>
        <Switch
          id="settings-wrapped-music"
          checked={draft.wrappedMusicEnabled}
          onCheckedChange={(checked) => onChange('wrappedMusicEnabled', checked)}
        />
      </Field>
    </FieldGroup>
  );
}

function SignUpSection({ draft, errors, onChange }: SectionProps) {
  return (
    <FieldGroup>
      <p className="text-muted-foreground text-sm">
        Controls who can create an account. Board-level restrictions are set on each board.
      </p>
      <EmailDomainsField
        id="settings-signup-domains"
        label="Allowed email domains"
        description="Leave empty to let anyone sign up."
        value={draft.signupAllowedDomains ?? []}
        error={errors.signupAllowedDomains}
        onChange={(domains) => onChange('signupAllowedDomains', domains)}
      />
    </FieldGroup>
  );
}

function ShortcutsSection() {
  const modifier = usePlatformModifier();
  const shortcuts = [
    { label: 'Open the command menu', keys: [modifier, 'K'] },
    { label: 'Toggle the sidebar', keys: [modifier, 'B'] },
    { label: 'Close a dialog or menu', keys: ['Esc'] },
  ];

  return (
    <ul className="divide-y rounded-lg border">
      {shortcuts.map(({ label, keys }) => (
        <li key={label} className="flex items-center justify-between px-4 py-3 text-sm">
          <span>{label}</span>
          <KbdGroup>
            {keys.map((key) => (
              <Kbd key={key}>{key}</Kbd>
            ))}
          </KbdGroup>
        </li>
      ))}
    </ul>
  );
}
