'use client';

import { useState } from 'react';
import { Bug, Lightbulb, Loader2, MessageCircle, MessageSquareHeart } from 'lucide-react';
import { DialogHeading } from '@/components/DialogHeading';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
} from '@/components/ui/dialog';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/lib/toast';
import { User } from '@/types';

type FeedbackType = 'bug' | 'idea' | 'other';
type Severity = 'low' | 'medium' | 'high';

const FEEDBACK_TYPES: { value: FeedbackType; label: string; icon: typeof Bug; placeholder: string }[] = [
  { value: 'bug', label: 'Bug', icon: Bug, placeholder: 'What happened, and what did you expect?' },
  { value: 'idea', label: 'Idea', icon: Lightbulb, placeholder: 'What would make Lean Coffee better for you?' },
  { value: 'other', label: 'Other', icon: MessageCircle, placeholder: 'Tell us anything.' },
];

interface FeedbackDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: Pick<User, 'name' | 'email'>;
}

export function FeedbackDialog({ open, onOpenChange, user }: FeedbackDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        {open && <FeedbackForm user={user} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function FeedbackForm({ user, onDone }: { user: FeedbackDialogProps['user']; onDone: () => void }) {
  const [type, setType] = useState<FeedbackType>('idea');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState<Severity>('medium');
  const [errors, setErrors] = useState({ title: '', description: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const activeType = FEEDBACK_TYPES.find((option) => option.value === type) ?? FEEDBACK_TYPES[0];

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const nextErrors = {
      title: title.trim() ? '' : 'Add a short title',
      description: description.trim() ? '' : 'Add a few details',
    };
    setErrors(nextErrors);
    if (nextErrors.title || nextErrors.description) return;

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/bugs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type,
          title: title.trim(),
          description: description.trim(),
          ...(type === 'bug' && { severity }),
          timestamp: new Date().toISOString(),
          userAgent: navigator.userAgent,
          userName: user.name,
          userEmail: user.email,
        }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to send feedback');
      }
      toast.success('Thanks! Your feedback was sent.');
      onDone();
    } catch (error) {
      console.error('Failed to send feedback:', error);
      toast.error('Could not send your feedback. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-6">
      <DialogHeading
        icon={MessageSquareHeart}
        title="Send feedback"
        description="Report a bug, share an idea, or tell us anything."
      />

      <FieldGroup className="gap-5">
        <Tabs value={type} onValueChange={(value) => setType(value as FeedbackType)}>
          <TabsList className="w-full">
            {FEEDBACK_TYPES.map(({ value, label, icon: Icon }) => (
              <TabsTrigger key={value} value={value}>
                <Icon />
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        <Field data-invalid={Boolean(errors.title) || undefined}>
          <FieldLabel htmlFor="feedback-title">Title</FieldLabel>
          <Input
            id="feedback-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="A short summary"
            maxLength={120}
            aria-invalid={Boolean(errors.title)}
          />
          {errors.title && <FieldError>{errors.title}</FieldError>}
        </Field>

        <Field data-invalid={Boolean(errors.description) || undefined}>
          <FieldLabel htmlFor="feedback-description">Details</FieldLabel>
          <Textarea
            id="feedback-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={activeType.placeholder}
            rows={5}
            aria-invalid={Boolean(errors.description)}
          />
          {errors.description && <FieldError>{errors.description}</FieldError>}
        </Field>

        {type === 'bug' && (
          <Field>
            <FieldLabel htmlFor="feedback-severity">Severity</FieldLabel>
            <Select value={severity} onValueChange={(value) => setSeverity(value as Severity)}>
              <SelectTrigger id="feedback-severity" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="low">Low: cosmetic or minor</SelectItem>
                <SelectItem value="medium">Medium: something does not work as expected</SelectItem>
                <SelectItem value="high">High: blocks a session</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        )}
      </FieldGroup>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="animate-spin" />}
          Send feedback
        </Button>
      </DialogFooter>
    </form>
  );
}
