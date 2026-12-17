
import os
from pathlib import Path
from datetime import datetime, timezone

from flask import Flask, jsonify, render_template, request
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import select


# =========================================
# CONFIGURAÇÃO
# =========================================

BASE_DIR = Path(__file__).resolve().parent.parent
INSTANCE_DIR = Path(__file__).resolve().parent / "instance"
INSTANCE_DIR.mkdir(parents=True, exist_ok=True)

app = Flask(
    __name__,
    template_folder=str(BASE_DIR / "frontend" / "templates"),
    static_folder=str(BASE_DIR / "frontend" / "static")
)

database_url = os.getenv("DATABASE_URL")

if database_url:
    if database_url.startswith("postgres://"):
        database_url = database_url.replace(
            "postgres://", "postgresql://", 1
        )

    if database_url.startswith("postgresql://"):
        database_url = database_url.replace(
            "postgresql://", "postgresql+psycopg2://", 1
        )

app.config["SQLALCHEMY_DATABASE_URI"] = (
    database_url
    or f"sqlite:///{(INSTANCE_DIR / 'conde_sucos.db').as_posix()}"
)
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

db = SQLAlchemy(app)


# =========================================
# MODELOS DO BANCO
# =========================================

class Category(db.Model):
    __tablename__ = "categories"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(80), unique=True, nullable=False)
    slug = db.Column(db.String(80), unique=True, nullable=False)


class Product(db.Model):
    __tablename__ = "products"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    description = db.Column(db.String(300))
    price_cents = db.Column(db.Integer, nullable=False)
    image_url = db.Column(db.String(500))
    available = db.Column(db.Boolean, default=True, nullable=False)

    category_id = db.Column(
        db.Integer,
        db.ForeignKey("categories.id"),
        nullable=False
    )

    category = db.relationship("Category")


class Order(db.Model):
    __tablename__ = "orders"

    id = db.Column(db.Integer, primary_key=True)
    customer_name = db.Column(db.String(120), nullable=False)
    notes = db.Column(db.String(500))
    total_cents = db.Column(db.Integer, nullable=False)
    status = db.Column(db.String(30), default="recebido", nullable=False)
    created_at = db.Column(
        db.DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False
    )

    items = db.relationship(
        "OrderItem",
        back_populates="order",
        cascade="all, delete-orphan"
    )


class OrderItem(db.Model):
    __tablename__ = "order_items"

    id = db.Column(db.Integer, primary_key=True)
    order_id = db.Column(
        db.Integer,
        db.ForeignKey("orders.id"),
        nullable=False
    )
    product_id = db.Column(
        db.Integer,
        db.ForeignKey("products.id"),
        nullable=False
    )

    product_name = db.Column(db.String(120), nullable=False)
    unit_price_cents = db.Column(db.Integer, nullable=False)
    quantity = db.Column(db.Integer, nullable=False)
    subtotal_cents = db.Column(db.Integer, nullable=False)

    order = db.relationship("Order", back_populates="items")


class PrintJob(db.Model):
    __tablename__ = "print_jobs"

    id = db.Column(db.Integer, primary_key=True)
    order_id = db.Column(
        db.Integer,
        db.ForeignKey("orders.id"),
        nullable=False
    )
    status = db.Column(
        db.String(30),
        default="aguardando",
        nullable=False
    )
    attempts = db.Column(db.Integer, default=0, nullable=False)
    created_at = db.Column(
        db.DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False
    )


# =========================================
# CATÁLOGO INICIAL
# =========================================

INITIAL_PRODUCTS = [
    ("Suco de Laranja", "Suco natural de laranja.", 900, "sucos"),
    ("Suco de Morango", "Morango batido e refrescante.", 1000, "sucos"),
    ("Suco Verde", "Combinação de vegetais e frutas.", 1200, "sucos"),
    ("Vitamina de Banana", "Banana batida com leite.", 1200, "vitaminas"),
    ("Vitamina de Morango", "Morango com leite.", 1300, "vitaminas"),
    ("Açaí Tradicional", "Açaí com acompanhamentos básicos.", 1600, "acai"),
    ("Sanduíche Natural", "Pão, frango desfiado e salada.", 1400, "sanduiches"),
    ("Misto Quente", "Pão, queijo e presunto.", 1100, "sanduiches"),
    ("Coxinha de Frango", "Massa crocante com frango.", 800, "salgados"),
    ("Pastel de Queijo", "Pastel frito com queijo.", 900, "salgados"),
    ("Fatia de Bolo", "Bolo caseiro.", 800, "outros"),
]

CATEGORY_NAMES = {
    "sucos": "Sucos Naturais",
    "vitaminas": "Vitaminas",
    "acai": "Açaí",
    "sanduiches": "Sanduíches",
    "salgados": "Salgados",
    "outros": "Outros",
}


def initialize_database():
    db.create_all()

    for slug, name in CATEGORY_NAMES.items():
        category = db.session.scalar(
            select(Category).where(Category.slug == slug)
        )

        if category is None:
            db.session.add(Category(name=name, slug=slug))

    db.session.commit()

    if db.session.scalar(select(Product.id).limit(1)) is not None:
        return

    categories = {
        category.slug: category
        for category in db.session.scalars(select(Category)).all()
    }

    for name, description, price, category_slug in INITIAL_PRODUCTS:
        db.session.add(
            Product(
                name=name,
                description=description,
                price_cents=price,
                category_id=categories[category_slug].id
            )
        )

    db.session.commit()


# =========================================
# ROTAS DO CARDÁPIO
# =========================================

@app.get("/")
def inicio():
    return render_template("index.html")


@app.get("/api/health")
def health():
    return jsonify({"status": "ok"})


@app.get("/api/products")
def list_products():
    products = db.session.scalars(
        select(Product)
        .where(Product.available.is_(True))
        .order_by(Product.id)
    ).all()

    return jsonify([
        {
            "id": product.id,
            "name": product.name,
            "description": product.description,
            "price_cents": product.price_cents,
            "price": product.price_cents / 100,
            "category": product.category.slug,
            "image_url": product.image_url
        }
        for product in products
    ])


# =========================================
# RECEBIMENTO DOS PEDIDOS
# =========================================

@app.post("/api/orders")
def create_order():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "Dados do pedido inválidos."}), 400

    customer_name = str(data.get("customer_name", "Cliente demonstração")).strip()
    notes = str(data.get("notes", "")).strip()
    items = data.get("items")

    if not customer_name or len(customer_name) > 120:
        return jsonify({"error": "Nome do cliente inválido."}), 400

    if len(notes) > 500:
        return jsonify({"error": "Observações muito longas."}), 400

    if not isinstance(items, list) or not items or len(items) > 30:
        return jsonify({"error": "O pedido precisa ter itens válidos."}), 400

    quantities = {}

    for item in items:
        if not isinstance(item, dict):
            return jsonify({"error": "Item inválido."}), 400

        try:
            product_id = int(item.get("product_id"))
            quantity = int(item.get("quantity"))
        except (TypeError, ValueError):
            return jsonify({"error": "Produto ou quantidade inválida."}), 400

        if product_id <= 0 or quantity < 1 or quantity > 50:
            return jsonify({"error": "Quantidade ou produto inválido."}), 400

        quantities[product_id] = quantities.get(product_id, 0) + quantity

        if quantities[product_id] > 50:
            return jsonify({"error": "Quantidade máxima excedida."}), 400

    products = db.session.scalars(
        select(Product).where(
            Product.id.in_(quantities.keys()),
            Product.available.is_(True)
        )
    ).all()

    product_map = {product.id: product for product in products}

    if len(product_map) != len(quantities):
        return jsonify({"error": "Um ou mais produtos não estão disponíveis."}), 400

    order = Order(
        customer_name=customer_name,
        notes=notes,
        total_cents=0
    )

    total = 0

    for product_id, quantity in quantities.items():
        product = product_map[product_id]
        subtotal = product.price_cents * quantity
        total += subtotal

        order.items.append(
            OrderItem(
                product_id=product.id,
                product_name=product.name,
                unit_price_cents=product.price_cents,
                quantity=quantity,
                subtotal_cents=subtotal
            )
        )

    order.total_cents = total

    try:
        db.session.add(order)
        db.session.flush()

        db.session.add(
            PrintJob(
                order_id=order.id,
                status="aguardando"
            )
        )

        db.session.commit()

    except Exception:
        db.session.rollback()
        app.logger.exception("Erro ao registrar pedido.")
        return jsonify({"error": "Não foi possível registrar o pedido."}), 500

    return jsonify({
        "message": "Pedido recebido com sucesso.",
        "order": {
            "id": order.id,
            "customer_name": order.customer_name,
            "total_cents": order.total_cents,
            "total": order.total_cents / 100,
            "status": order.status,
            "items": [
                {
                    "name": item.product_name,
                    "quantity": item.quantity,
                    "unit_price_cents": item.unit_price_cents,
                    "subtotal_cents": item.subtotal_cents
                }
                for item in order.items
            ]
        }
    }), 201


# =========================================
# INICIALIZAÇÃO
# =========================================

with app.app_context():
    initialize_database()


if __name__ == "__main__":
    app.run(debug=True)
