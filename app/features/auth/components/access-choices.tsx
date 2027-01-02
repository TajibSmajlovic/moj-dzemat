import { Checkbox } from "#app/components/ui/checkbox";

type Choice = { id: string; name: string; description: string };

export function AccessChoices({
  name,
  legend,
  choices,
  selected,
}: {
  name: "roles" | "permissions";
  legend: string;
  choices: Choice[];
  selected: string[];
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <div className="divide-border divide-y rounded-lg border">
        {choices.map((choice) => (
          <label
            key={choice.id}
            htmlFor={name + "-" + choice.id}
            className="hover:bg-muted/40 flex cursor-pointer items-start gap-3 p-3 text-sm"
          >
            <Checkbox
              id={name + "-" + choice.id}
              name={name}
              value={choice.id}
              defaultChecked={selected.includes(choice.id)}
              className="mt-0.5"
            />
            <span className="min-w-0">
              <span className="block font-medium wrap-anywhere">{choice.name}</span>
              <span className="text-muted-foreground">{choice.description}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
