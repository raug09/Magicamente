import { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Alert, Badge, Button, Card, Group, List, Select, Stack, TagsInput, Text, Textarea, TextInput, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { request } from '../../api/client';
import type { User } from '../../api/types';
import { ME_KEY, useAuth } from '../../auth/AuthProvider';
import { ErrorAlert } from '../../components/ErrorAlert';
import { timeZoneOptions } from '../../lib/timezones';

const STATUS: Record<string, { label: string; color: string }> = {
  pendiente: { label: 'Pendiente de revisión', color: 'yellow' },
  rechazado: { label: 'Rechazada', color: 'red' },
  aprobado: { label: 'Aprobada', color: 'teal' },
};

const DOCUMENT_LABELS: Record<string, string> = {
  tarjeta_profesional: 'Tarjeta profesional',
  cedula: 'Cédula de ciudadanía',
  diploma: 'Diploma de psicología',
};

const DOCUMENT_STATUS: Record<string, { label: string; color: string }> = {
  pendiente: { label: 'Sin revisar', color: 'gray' },
  ok: { label: 'Correcto', color: 'teal' },
  rechazado: { label: 'Rechazado', color: 'red' },
};

/** Perfil: datos personales y zona horaria; para psicólogos, también su presentación y el estado de su verificación. */
export function ProfilePage() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <Stack gap="xl">
      <Title order={2}>Mi perfil</Title>
      {user.role === 'psicologo' && <VerificationCard user={user} />}
      {/* `key` vuelve a cargar el formulario si cambia el usuario. */}
      <ProfileForm key={user._id} user={user} />
    </Stack>
  );
}

function ProfileForm({ user }: { user: User }) {
  const queryClient = useQueryClient();
  const isPsychologist = user.role === 'psicologo';
  const [name, setName] = useState(user.name);
  const [timezone, setTimezone] = useState(user.timezone ?? 'UTC');
  const [description, setDescription] = useState(user.description ?? '');
  const [studies, setStudies] = useState<string[]>(user.studies ?? []);
  const zones = useMemo(() => timeZoneOptions(user.timezone), [user.timezone]);

  const save = useMutation({
    mutationFn: () =>
      request<User>(`/api/users/${user._id}`, {
        method: 'PUT',
        // Solo los campos que cada rol puede cambiar: otro campo daría 403.
        body: isPsychologist ? { name, timezone, description, studies } : { name, timezone },
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(ME_KEY, updated);
      notifications.show({ color: 'teal', message: 'Perfil guardado.' });
    },
  });

  return (
    <Card withBorder radius="md" padding="lg">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate();
        }}
      >
        <Stack>
          <Title order={3}>Datos</Title>
          <ErrorAlert error={save.error} />
          <TextInput label="Nombre" required maxLength={100} value={name} onChange={(e) => setName(e.currentTarget.value)} />
          <Select
            label="Zona horaria"
            description="Las horas de citas y horarios se muestran en esta zona"
            searchable
            allowDeselect={false}
            nothingFoundMessage="No hay zonas con ese nombre"
            data={zones}
            value={timezone}
            onChange={(value) => value && setTimezone(value)}
          />
          {isPsychologist && (
            <>
              <Textarea
                label="Presentación"
                description="La ven los pacientes en tu perfil"
                autosize
                minRows={3}
                maxLength={2000}
                value={description}
                onChange={(e) => setDescription(e.currentTarget.value)}
              />
              <TagsInput
                label="Formación"
                description="Escribe y pulsa Enter para añadir cada título o especialidad"
                placeholder="Añade un título y pulsa Enter"
                maxTags={30}
                value={studies}
                onChange={setStudies}
              />
            </>
          )}
          {isPsychologist && timezone !== user.timezone && (
            <Text size="sm" c="dimmed">
              Cambiar la zona no mueve los horarios ya publicados: siguen siendo a la misma hora real.
            </Text>
          )}
          <Group>
            <Button type="submit" loading={save.isPending}>
              Guardar cambios
            </Button>
          </Group>
        </Stack>
      </form>
    </Card>
  );
}

function VerificationCard({ user }: { user: User }) {
  const status = STATUS[user.verificationStatus] ?? { label: user.verificationStatus, color: 'gray' };
  return (
    <Card withBorder radius="md" padding="lg">
      <Stack>
        <Group justify="space-between">
          <Title order={3}>Verificación profesional</Title>
          <Badge color={status.color} variant="light" size="lg">
            {status.label}
          </Badge>
        </Group>
        {user.verificationStatus === 'rechazado' && user.verificationMessage && (
          <Alert color="red" title="Motivo">
            {user.verificationMessage}
          </Alert>
        )}
        {user.verificationStatus !== 'aprobado' && (
          <Text size="sm" c="dimmed">
            Mientras tu cuenta no esté aprobada no apareces en el listado ni puedes publicar horarios. La subida de documentos desde la web
            llegará pronto; mientras tanto, escribe al equipo de Magicamente.
          </Text>
        )}
        {user.verificationDocuments && user.verificationDocuments.length > 0 && (
          <List spacing="xs">
            {user.verificationDocuments.map((document) => {
              const documentStatus = DOCUMENT_STATUS[document.status] ?? { label: document.status, color: 'gray' };
              return (
                <List.Item key={document.key}>
                  <Group gap="xs">
                    <Text size="sm">{DOCUMENT_LABELS[document.key] ?? document.key}</Text>
                    <Badge size="sm" variant="light" color={documentStatus.color}>
                      {document.file ? documentStatus.label : 'Sin subir'}
                    </Badge>
                  </Group>
                  {document.status === 'rechazado' && document.note && (
                    <Text size="xs" c="red">
                      {document.note}
                    </Text>
                  )}
                </List.Item>
              );
            })}
          </List>
        )}
      </Stack>
    </Card>
  );
}
