import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, Card, Group, Loader, Pagination, Stack, Text, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { request } from '../../api/client';
import type { MyAppointment, Page } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { ErrorAlert } from '../../components/ErrorAlert';
import { formatDay, formatTime, hasStarted } from '../../lib/format';

const PAGE_SIZE = 10;

const STATE_LABEL: Record<string, { label: string; color: string }> = {
  pendiente: { label: 'Pendiente', color: 'blue' },
  completada: { label: 'Completada', color: 'teal' },
  cancelada: { label: 'Cancelada', color: 'gray' },
};

/** Nombre de la otra persona: el psicólogo para el paciente y el paciente para el psicólogo (el backend lo envía como objeto). */
const otherPartyName = (appointment: MyAppointment, role?: string): string => {
  const other = role === 'psicologo' ? appointment.patientId : appointment.psychologistId;
  return typeof other === 'object' && other !== null ? other.name : '—';
};

export function MyAppointmentsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const timeZone = user?.timezone ?? 'UTC';
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: ['appointments', page],
    queryFn: () => request<Page<MyAppointment>>('/api/appointments/appointment', { query: { page, limit: PAGE_SIZE } }),
    placeholderData: (previous) => previous,
  });

  const cancel = useMutation({
    mutationFn: (id: string) => request(`/api/appointments/appointment/cancel/${id}`, { method: 'PATCH' }),
    onSuccess: () => {
      notifications.show({ color: 'teal', message: 'Cita cancelada. La hora queda libre.' });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
    },
    onError: (err) => {
      notifications.show({ color: 'red', message: err instanceof Error ? err.message : 'No se pudo cancelar.' });
    },
  });

  // Solo el psicólogo de la cita, y una vez pasada la hora.
  const complete = useMutation({
    mutationFn: (id: string) => request(`/api/appointments/appointment/update/${id}`, { method: 'PATCH', body: { state: 'completada' } }),
    onSuccess: () => {
      notifications.show({ color: 'teal', message: 'Cita marcada como completada.' });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
    },
    onError: (err) => {
      notifications.show({ color: 'red', message: err instanceof Error ? err.message : 'No se pudo actualizar.' });
    },
  });

  const isPsychologist = user?.role === 'psicologo';

  return (
    <Stack>
      <Title order={2}>Mis citas</Title>
      <ErrorAlert error={query.error} />
      {query.isPending && <Loader />}
      {query.data && query.data.items.length === 0 && (
        <Text c="dimmed">
          {isPsychologist
            ? 'Aún no tienes citas. Aparecerán aquí cuando un paciente reserve uno de tus horarios.'
            : 'Aún no tienes citas. Busca un psicólogo para reservar la primera.'}
        </Text>
      )}

      {query.data?.items.map((appointment) => {
        const state = STATE_LABEL[appointment.state] ?? { label: appointment.state, color: 'gray' };
        const canCancel = appointment.state === 'pendiente' && !hasStarted(appointment.time);
        const canComplete = isPsychologist && appointment.state === 'pendiente' && hasStarted(appointment.time);
        return (
          <Card key={appointment._id} withBorder radius="md" padding="lg">
            <Group justify="space-between" align="center">
              <Stack gap={4}>
                <Text fw={600}>{otherPartyName(appointment, user?.role)}</Text>
                <Text size="sm">
                  {formatDay(appointment.time, timeZone)} · {formatTime(appointment.time, timeZone)}
                </Text>
                <Badge color={state.color} variant="light">
                  {state.label}
                </Badge>
              </Stack>
              {canComplete && (
                <Button
                  variant="light"
                  loading={complete.isPending && complete.variables === appointment._id}
                  onClick={() => complete.mutate(appointment._id)}
                >
                  Marcar como completada
                </Button>
              )}
              {canCancel && (
                <Button
                  variant="outline"
                  color="red"
                  loading={cancel.isPending && cancel.variables === appointment._id}
                  onClick={() => cancel.mutate(appointment._id)}
                >
                  Cancelar
                </Button>
              )}
            </Group>
          </Card>
        );
      })}

      {query.data && query.data.pages > 1 && <Pagination total={query.data.pages} value={page} onChange={setPage} mt="md" />}
    </Stack>
  );
}
