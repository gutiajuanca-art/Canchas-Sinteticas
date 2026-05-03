import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

const ADMIN_ROOM = 'admin_room';

@WebSocketGateway({
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
  transports: ['websocket', 'polling'],
})
export class EventsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private connectedClients = 0;

  handleConnection(client: Socket) {
    this.connectedClients++;
    console.log(`Cliente conectado: ${client.id} | Total: ${this.connectedClients}`);
  }

  handleDisconnect(client: Socket) {
    this.connectedClients--;
    console.log(`Cliente desconectado: ${client.id} | Total: ${this.connectedClients}`);
  }

  @SubscribeMessage('join_cancha')
  handleJoinCancha(client: Socket, payload: { cancha_id: number; fecha: string }) {
    const room = `cancha_${payload.cancha_id}_${payload.fecha}`;
    client.join(room);
    client.emit('joined', { room });
  }

  // Los paneles admin se unen a esta sala para recibir solo eventos de gestión
  @SubscribeMessage('join_admin')
  handleJoinAdmin(client: Socket) {
    client.join(ADMIN_ROOM);
    client.emit('joined_admin', {});
  }

  emitReservaCreada(reserva: any) {
    const room = `cancha_${reserva.cancha_id}_${reserva.fecha.toISOString().split('T')[0]}`;
    this.server.to(room).emit('reserva_creada', reserva);
    // Solo admins reciben el evento de gestión
    this.server.to(ADMIN_ROOM).emit('admin_reserva_creada', reserva);
  }

  emitReservaConfirmada(reserva: any) {
    const room = `cancha_${reserva.cancha_id}_${reserva.fecha.toISOString().split('T')[0]}`;
    this.server.to(room).emit('reserva_confirmada', reserva);
    this.server.to(ADMIN_ROOM).emit('admin_reserva_confirmada', reserva);
    // El cliente que hizo la reserva escucha su ID específico — sigue siendo broadcast
    // porque no sabemos qué socket corresponde a ese cliente
    this.server.emit(`reserva_${reserva.id}_actualizada`, reserva);
  }

  emitReservaRechazada(reserva: any) {
    const room = `cancha_${reserva.cancha_id}_${reserva.fecha.toISOString().split('T')[0]}`;
    this.server.to(room).emit('reserva_rechazada', reserva);
    this.server.to(ADMIN_ROOM).emit('admin_reserva_rechazada', reserva);
    this.server.emit(`reserva_${reserva.id}_actualizada`, reserva);
  }

  emitReservaActualizada(reserva: any) {
    this.server.to(ADMIN_ROOM).emit('admin_reserva_actualizada', reserva);
    this.server.emit(`reserva_${reserva.id}_actualizada`, reserva);
  }
}
