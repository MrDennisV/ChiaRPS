/**
 * EventEmitter - Simple browser-compatible EventEmitter implementation
 */
export class EventEmitter {
    private listeners: Map<string, Set<Function>> = new Map();

    /**
     * Add a listener for an event
     */
    on(event: string, listener: Function): this {
        if (!this.listeners.has(event)) {
            this.listeners.set(event, new Set());
        }
        this.listeners.get(event)!.add(listener);
        return this;
    }

    /**
     * Remove a listener for an event
     */
    off(event: string, listener: Function): this {
        const eventListeners = this.listeners.get(event);
        if (eventListeners) {
            eventListeners.delete(listener);
        }
        return this;
    }

    /**
     * Emit an event with optional arguments
     */
    emit(event: string, ...args: any[]): boolean {
        const eventListeners = this.listeners.get(event);
        if (eventListeners && eventListeners.size > 0) {
            eventListeners.forEach(listener => {
                try {
                    listener(...args);
                } catch (error) {
                    console.error(`Error in event listener for "${event}":`, error);
                }
            });
            return true;
        }
        return false;
    }

    /**
     * Remove all listeners for an event, or all listeners if no event specified
     */
    removeAllListeners(event?: string): this {
        if (event) {
            this.listeners.delete(event);
        } else {
            this.listeners.clear();
        }
        return this;
    }

    /**
     * Add a one-time listener for an event
     */
    once(event: string, listener: Function): this {
        const onceWrapper = (...args: any[]) => {
            this.off(event, onceWrapper);
            listener(...args);
        };
        return this.on(event, onceWrapper);
    }

    /**
     * Get the number of listeners for an event
     */
    listenerCount(event: string): number {
        const eventListeners = this.listeners.get(event);
        return eventListeners ? eventListeners.size : 0;
    }
}
