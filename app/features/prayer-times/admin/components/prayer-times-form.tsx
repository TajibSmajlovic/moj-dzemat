import type { ReactNode } from "react";

import { FormProvider, getFormProps, useForm, type SubmissionResult } from "@conform-to/react";
import { parseWithZod } from "@conform-to/zod/v4";

import { AdminPanel } from "#app/components/admin/admin-panel";
import { EditorForm } from "#app/components/forms/editor-form";
import { FormActions } from "#app/components/forms/form-actions";
import { InputField } from "#app/components/forms/input-field";
import { Button } from "#app/components/ui/button";
import { BAJRAM_NOTICE_DAYS, type PrayerTimes } from "#app/features/prayer-times/prayer-times";
import { PrayerTimesSchema } from "#app/features/prayer-times/prayer-times-schema";
import { clockLabel, dateToYmd } from "#app/lib/date";

type Props = {
  times: PrayerTimes;
  lastResult: SubmissionResult<string[]> | null;
  submitting: boolean;
};

const clockValue = (minute: number | null) => (minute === null ? "" : clockLabel(minute));
const dayValue = (day: Date | null) => (day ? dateToYmd(day) : "");

export function PrayerTimesForm({ times, lastResult, submitting }: Props) {
  const [form, fields] = useForm({
    id: "prayer-times",
    lastResult,
    defaultValue: {
      sabahMinute: clockValue(times.sabahMinute),
      dzumaWinterMinute: clockValue(times.dzumaWinterMinute),
      dzumaSummerMinute: clockValue(times.dzumaSummerMinute),
      teravijaMinute: clockValue(times.teravijaMinute),
      teravijaFrom: dayValue(times.teravijaFrom),
      teravijaUntil: dayValue(times.teravijaUntil),
      bajramMinute: clockValue(times.bajramMinute),
      bajramOn: dayValue(times.bajramOn),
    },
    shouldValidate: "onSubmit",
    shouldRevalidate: "onInput",
    onValidate({ formData }) {
      return parseWithZod(formData, { schema: PrayerTimesSchema });
    },
  });

  return (
    <AdminPanel>
      <EditorForm method="post" {...getFormProps(form)}>
        <div className="divide-border divide-y px-4 sm:px-6">
          <FormProvider context={form.context}>
            <Prayer title="Sabah" hint="Vrijedi dok ga ne promijenite.">
              <InputField label="Vrijeme" type="time" field={fields.sabahMinute} />
            </Prayer>

            <Prayer
              title="Džuma"
              hint="Stranica sama prelazi s jednog vremena na drugo kad se pomjeri sat."
            >
              <InputField label="Zimi" type="time" field={fields.dzumaWinterMinute} />
              <InputField label="Ljeti" type="time" field={fields.dzumaSummerMinute} />
            </Prayer>

            <Prayer
              title="Teravija"
              hint="Vidi se samo od prve do zadnje teravije. Ako se vrijeme pomjeri u toku ramazana, promijenite ga ovdje."
            >
              <InputField label="Vrijeme" type="time" field={fields.teravijaMinute} />
              <InputField label="Prva teravija" type="date" field={fields.teravijaFrom} />
              <InputField label="Zadnja teravija" type="date" field={fields.teravijaUntil} />
            </Prayer>

            <Prayer
              title="Bajram-namaz"
              hint={`Vidi se ${BAJRAM_NOTICE_DAYS} dana prije Bajrama i na sam Bajram.`}
            >
              <InputField label="Vrijeme" type="time" field={fields.bajramMinute} />
              <InputField label="Dan" type="date" field={fields.bajramOn} />
            </Prayer>
          </FormProvider>
        </div>

        <FormActions sticky>
          <Button type="submit" className="min-h-11" disabled={submitting}>
            {submitting ? "Spremanje…" : "Spremi izmjene"}
          </Button>
        </FormActions>
      </EditorForm>
    </AdminPanel>
  );
}

function Prayer({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0 py-5 sm:py-6">
      <legend className="font-display text-foreground float-left w-full text-lg font-semibold">
        {title}
      </legend>
      <p className="text-muted-foreground mb-4 text-sm">{hint}</p>
      <div className="grid gap-4 sm:grid-cols-3">{children}</div>
    </fieldset>
  );
}
