'use client';
import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ChevronRight, ChevronLeft, Compass, LayoutDashboard, ShoppingCart, Package, ChefHat, Boxes, Users, Truck, BarChart3 } from 'lucide-react';

const tourSteps = [
  {
    target: 'dashboard',
    icon: LayoutDashboard,
    title: 'Dashboard',
    description: 'Aquí ves las métricas clave de tu restaurante: ventas del día, pedidos activos, ticket promedio y más.',
    tip: 'Revisa esta pantalla cada mañana para empezar el día.'
  },
  {
    target: 'pos',
    icon: ShoppingCart,
    title: 'POS - Caja',
    description: 'El corazón del sistema. Selecciona productos, agrega variantes y extras, y procesa pagos en efectivo, tarjeta, transferencia o Nequi.',
    tip: 'Usa los números del 1 al 9 para cambiar rápido de categoría.'
  },
  {
    target: 'products',
    icon: Package,
    title: 'Productos',
    description: 'Gestiona tu menú: crea productos con variantes (tamaños), extras y asigna ingredientes para control de inventario.',
    tip: 'Usa variantes para diferentes presentaciones del mismo producto.'
  },
  {
    target: 'kitchen',
    icon: ChefHat,
    title: 'Cocina',
    description: 'Pantalla KDS (Kitchen Display System). Los pedidos llegan en tiempo real con temporizador. Marca como "En preparación" y luego "Listo".',
    tip: 'Los pedidos nuevos aparecen automáticamente sin refrescar.'
  },
  {
    target: 'inventory',
    icon: Boxes,
    title: 'Inventario',
    description: 'Controla el stock de ingredientes. Recibe alertas cuando un insumo está por debajo del mínimo.',
    tip: 'Registra movimientos de entrada y salida para mantener el stock actualizado.'
  },
  {
    target: 'customers',
    icon: Users,
    title: 'Clientes',
    description: 'Administra tu base de clientes, consulta su historial de pedidos y domicilios, y acumulan puntos de fidelidad.',
    tip: 'Busca clientes por nombre o teléfono desde el POS.'
  },
  {
    target: 'deliveries',
    icon: Truck,
    title: 'Domicilios',
    description: 'Gestiona pedidos para entrega a domicilio. Actualiza el estado desde preparación hasta entregado.',
    tip: 'Los domicilios activos se muestran en tarjetas para fácil seguimiento.'
  },
  {
    target: 'reports',
    icon: BarChart3,
    title: 'Reportes',
    description: 'Analiza ventas por período, productos más vendidos y métodos de pago. Exporta datos en JSON.',
    tip: 'Usa los filtros de fecha para analizar períodos específicos.'
  }
];

export function OnboardingTour() {
  const [isOpen, setIsOpen] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [isFirstUse, setIsFirstUse] = useState(false);

  useEffect(() => {
    const hasSeenTour = localStorage.getItem('paniko_tour_completed');
    if (!hasSeenTour) {
      setIsFirstUse(true);
      setIsOpen(true);
    }
  }, []);

  const handleComplete = () => {
    localStorage.setItem('paniko_tour_completed', 'true');
    setIsOpen(false);
    setIsFirstUse(false);
  };

  const handleSkip = () => {
    localStorage.setItem('paniko_tour_completed', 'true');
    setIsOpen(false);
    setIsFirstUse(false);
  };

  const step = tourSteps[currentStep];
  const Icon = step.icon;
  const isLast = currentStep === tourSteps.length - 1;
  const progress = ((currentStep + 1) / tourSteps.length) * 100;

  return (
    <>
      {/* Tour trigger button (always visible for re-play) */}
      <button
        onClick={() => { setIsOpen(true); setCurrentStep(0); }}
        className="fixed bottom-6 right-6 z-50 w-12 h-12 rounded-full bg-paniko text-white shadow-lg hover:shadow-xl hover:bg-paniko-light active:scale-95 transition-all duration-200 flex items-center justify-center"
        title="Tour guiado"
      >
        <Compass className="w-5 h-5" />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/30 backdrop-blur-sm"
              onClick={handleSkip}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-gray-100 overflow-hidden"
            >
              {/* Progress bar */}
              <div className="h-1 bg-gray-100">
                <motion.div
                  className="h-full bg-paniko"
                  initial={{ width: `${(currentStep / tourSteps.length) * 100}%` }}
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 0.4 }}
                />
              </div>

              {/* Close button */}
              <button
                onClick={handleSkip}
                className="absolute top-4 right-4 p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-all duration-200"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="p-8">
                {/* Step indicator + icon */}
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-12 h-12 rounded-2xl bg-purple-50 flex items-center justify-center">
                    <Icon className="w-6 h-6 text-paniko" />
                  </div>
                  <div>
                    <span className="text-xs font-medium text-gray-400">
                      Paso {currentStep + 1} de {tourSteps.length}
                    </span>
                    <h3 className="text-lg font-bold text-gray-900">{step.title}</h3>
                  </div>
                </div>

                {/* Description */}
                <p className="text-gray-600 text-sm leading-relaxed mb-4">
                  {step.description}
                </p>

                {/* Tip */}
                <div className="p-4 rounded-2xl bg-purple-50 border border-purple-100 mb-8">
                  <p className="text-xs font-semibold text-paniko mb-1">💡 Consejo</p>
                  <p className="text-sm text-gray-700">{step.tip}</p>
                </div>

                {/* Navigation */}
                <div className="flex items-center justify-between">
                  <button
                    onClick={handleSkip}
                    className="text-sm text-gray-400 hover:text-gray-600 transition-colors px-3 py-2"
                  >
                    Saltar tutorial
                  </button>

                  <div className="flex items-center gap-2">
                    {currentStep > 0 && (
                      <button
                        onClick={() => setCurrentStep((s) => s - 1)}
                        className="w-10 h-10 rounded-xl border border-gray-200 flex items-center justify-center text-gray-600 hover:bg-gray-50 active:scale-95 transition-all duration-200"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      onClick={() => isLast ? handleComplete() : setCurrentStep((s) => s + 1)}
                      className="px-6 h-10 rounded-xl bg-paniko text-white font-semibold text-sm hover:bg-paniko-light active:scale-95 transition-all duration-200 flex items-center gap-2 shadow-sm"
                    >
                      {isLast ? '¡Comenzar!' : 'Siguiente'}
                      {!isLast && <ChevronRight className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
