import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Anchor,
  Badge,
  Button,
  Card,
  Group,
  Loader,
  Modal,
  NumberInput,
  Pagination,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { request } from '../../api/client';
import type { Page, Schedule } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { ErrorAlert } from '../../components/ErrorAlert';
import { dayKey, formatDay, formatTime, todayIn } from '../../lib/format';

const PAGE_SIZE = 20;

type Filter = 'all' | 'free' | 'booked';

interface CreateResult {
  message: string;
  schedules: Schedule[];
  skipped: string[];
}

/** Agenda del psicólogo: crear, ver, mover y borrar sus franjas. Las horas son las de su zona horaria. */
export function AgendaPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const timeZone = user?.timezone ?? 'UTC';
  const today = todayIn(timeZone);
  const approved = user?.verificationStatus === 'aprobado';

  const [filter, setFilter] = useState<Filter>('all');
  const [page, setPage] = useState(1);
  const [moving, setMoving] = useState<Schedule | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState<string | null>(null);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['agenda'] });
    queryClient.invalidateQueries({ queryKey: ['slots'] });
  };

  const slots = useQuery({
    queryKey: ['agenda', user?._id, filter, page],
    queryFn: () =>
      request<Page<Schedule>>(`/api/schedule/${user!._id}`, {
        query: {
          from: today,
          available: filter === 'all' ? undefined : filter === 'free' ? 'true' : 'false',
          page,
          limit: PAGE_SIZE,
        },
      }),
    enabled: Boolean(user?._id),
    placeholderData: (previous) => previous,
  });

  const remove = useMutation({
    mutationFn: (id: string) => request(`/api/schedule/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      notifications.show({ color: 'teal', message: 'Horario borrado.' });
      setConfirmingDelete(null);
      invalidate();
    },
    onError: (err) => notifications.show({ color: 'red', message: err instanceof Error ? err.message : 'No se pudo borrar.' }),
  });

  if (user?.role !== 'psicologo') {
    return <Alert color="gray">La agenda es para psicólogos.</Alert>;
  }

  return (
    <Stack>
      <Title order={2}>Mi agenda</Title>
      <Text size="sm" c="dimmed">
        Las horas están en tu zona horaria ({timeZone}). Puedes cambiarla en{' '}
        <Anchor component={Link} to="/perfil">
          tu perfil
        </Anchor>
        .
      </Text>

      {!approved && (
        <Alert color={user.verificationStatus === 'rechazado' ? 'red' : 'yellow'} title="Tu cuenta aún no está aprobada">
          Podrás publicar horarios cuando el equipo apruebe tu verificación. Revisa el estado en{' '}
          <Anchor component={Link} to="/perfil">
            tu perfil
          </Anchor>
          .
        </Alert>
      )}

      <CreateSlotsForm today={today} disabled={!approved} onCreated={invalidate} />

      <Group justify="space-between" mt="md">
        <Title order={3}>Próximos horarios</Title>
        <SegmentedControl
          value={filter}
          onChange={(value) => {
            setFilter(value as Filter);
            setPage(1);
          }}
          data={[
            { value: 'all', label: 'Todos' },
            { value: 'free', label: 'Libres' },
            { value: 'booked', label: 'Reservados' },
          ]}
        />
      </Group>

      <ErrorAlert error={slots.error} />
      {slots.isPending && <Loader />}
      {slots.data && slots.data.items.length === 0 && <Text c="dimmed">No hay horarios con este filtro.</Text>}

      {slots.data?.items.map((slot) => (
        <Card key={slot._id} withBorder radius="md" padding="md">
          <Group justify="space-between" wrap="wrap">
            <Stack gap={2}>
              <Text fw={600}>
                {formatDay(slot.startsAt, timeZone)} · {formatTime(slot.startsAt, timeZone)}
              </Text>
              <Badge color={slot.isAvailable ? 'teal' : 'blue'} variant="light">
                {slot.isAvailable ? 'Libre' : 'Reservado'}
              </Badge>
            </Stack>
            {slot.isAvailable &&
              (confirmingDelete === slot._id ? (
                <Group gap="xs">
                  <Button size="xs" color="red" loading={remove.isPending} onClick={() => remove.mutate(slot._id)}>
                    Confirmar borrado
                  </Button>
                  <Button size="xs" variant="default" onClick={() => setConfirmingDelete(null)}>
                    No
                  </Button>
                </Group>
              ) : (
                <Group gap="xs">
                  <Button size="xs" variant="light" onClick={() => setMoving(slot)}>
                    Mover
                  </Button>
                  <Button size="xs" variant="subtle" color="red" onClick={() => setConfirmingDelete(slot._id)}>
                    Borrar
                  </Button>
                </Group>
              ))}
          </Group>
        </Card>
      ))}

      {slots.data && slots.data.pages > 1 && <Pagination total={slots.data.pages} value={page} onChange={setPage} mt="md" />}

      <MoveSlotModal
        slot={moving}
        timeZone={timeZone}
        today={today}
        onClose={() => setMoving(null)}
        onMoved={() => {
          setMoving(null);
          invalidate();
        }}
      />
    </Stack>
  );
}

function CreateSlotsForm({ today, disabled, onCreated }: { today: string; disabled: boolean; onCreated: () => void }) {
  const [day, setDay] = useState(today);
  const [hour, setHour] = useState('09:00');
  const [repeatWeeks, setRepeatWeeks] = useState<number>(1);

  const create = useMutation({
    mutationFn: () => request<CreateResult>('/api/schedule', { method: 'POST', body: { day, hour, repeatWeeks } }),
    onSuccess: (result) => {
      const created = result.schedules.length;
      const skipped = result.skipped.length;
      notifications.show({
        color: 'teal',
        message:
          `${created === 1 ? 'Se creó 1 horario' : `Se crearon ${created} horarios`}.` +
          (skipped > 0 ? ` ${skipped} ya existían y se omitieron.` : ''),
      });
      onCreated();
    },
  });

  return (
    <Card withBorder radius="md" padding="lg">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          create.mutate();
        }}
      >
        <Stack>
          <Title order={3}>Publicar horario</Title>
          <ErrorAlert error={create.error} />
          <SimpleGrid cols={{ base: 1, sm: 3 }}>
            <TextInput label="Día" type="date" required min={today} value={day} onChange={(e) => setDay(e.currentTarget.value)} />
            <TextInput label="Hora" type="time" required value={hour} onChange={(e) => setHour(e.currentTarget.value)} />
            <NumberInput
              label="Repetir"
              description="Semanas seguidas (1 = solo ese día)"
              min={1}
              max={26}
              clampBehavior="strict"
              allowDecimal={false}
              value={repeatWeeks}
              onChange={(value) => setRepeatWeeks(typeof value === 'number' ? value : 1)}
            />
          </SimpleGrid>
          <Group>
            <Button type="submit" loading={create.isPending} disabled={disabled}>
              Publicar
            </Button>
          </Group>
        </Stack>
      </form>
    </Card>
  );
}

function MoveSlotModal({
  slot,
  timeZone,
  today,
  onClose,
  onMoved,
}: {
  slot: Schedule | null;
  timeZone: string;
  today: string;
  onClose: () => void;
  onMoved: () => void;
}) {
  return (
    <Modal opened={slot !== null} onClose={onClose} title="Mover horario" centered>
      {/* `key` reinicia el formulario con los datos de cada franja. */}
      {slot && <MoveSlotForm key={slot._id} slot={slot} timeZone={timeZone} today={today} onMoved={onMoved} />}
    </Modal>
  );
}

function MoveSlotForm({ slot, timeZone, today, onMoved }: { slot: Schedule; timeZone: string; today: string; onMoved: () => void }) {
  const [day, setDay] = useState(dayKey(slot.startsAt, timeZone));
  const [hour, setHour] = useState(formatTime(slot.startsAt, timeZone));

  const move = useMutation({
    mutationFn: () => request(`/api/schedule/${slot._id}`, { method: 'PUT', body: { day, hour } }),
    onSuccess: () => {
      notifications.show({ color: 'teal', message: 'Horario movido.' });
      onMoved();
    },
  });

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        move.mutate();
      }}
    >
      <Stack>
        <ErrorAlert error={move.error} />
        <TextInput label="Nuevo día" type="date" required min={today} value={day} onChange={(e) => setDay(e.currentTarget.value)} />
        <TextInput label="Nueva hora" type="time" required value={hour} onChange={(e) => setHour(e.currentTarget.value)} />
        <Button type="submit" loading={move.isPending}>
          Guardar
        </Button>
      </Stack>
    </form>
  );
}
